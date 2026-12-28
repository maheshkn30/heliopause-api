// const { promisify } = require('util')
const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const axios = require('axios')
const User = require('./../models/newusers.model')
const { sendEmail } = require('../services/mailjet.mailer')

// Generate JWT
const signToken = (id) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured')
  }
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '10d' })
}

// Cookie configuration
const cookieOptions = () => {
  const days = Number(process.env.JWT_COOKIE_EXPIRED || 10)

  if (!Number.isFinite(days) || days <= 0) {
    throw new Error('Invalid JWT_COOKIE_EXPIRED configuration')
  }

  return {
    expires: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
    httpOnly: true,
    secure: process.env.NODE_ENV === 'Prod',
    sameSite: 'lax',
  }
}

// OTP Generation
const generateOtp = (length = 6) => {
  const min = 10 ** (length - 1)
  const max = 10 ** length
  return String(crypto.randomInt(min, max))
}

// Mobile OTP Service
const sendMobileOtp = async (mobileNo) => {
  try {
    const otp = generateOtp(6)
    const otpResponse = await axios.post(
      'https://otpflow.in/send-otp',
      {
        number: mobileNo,
        purpose: 'Heliopause OTP Verification',
        ttl: process.env.OTP_EXPIRES || 5,
        otp,
        otp_length: 6,
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OTPFLOW_AUTH_KEY}`,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    )

    return { success: true, otp, response: otpResponse }
  } catch (err) {
    console.error('OTP Error:', err.response?.data || err.message)
    throw new Error('OTP_SEND_FAILED')
  }
}

// Mobile Verification Service
const verifyMobileOtp = async (otpId, otp) => {
  try {
    const verifyResponse = await axios.post(
      'https://otpflow.in/verify-otp',
      {
        otp_id: otpId,
        otp,
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OTPFLOW_AUTH_KEY}`,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    )

    return { success: true, response: verifyResponse }
  } catch (err) {
    console.error('OTP Verification Error:', err.response?.data || err.message)
    throw new Error('OTP_VERIFICATION_FAILED')
  }
}

// Email Signup
exports.signup = async (req, res, next) => {
  try {
    // 1. Get validated data
    const {  email, password, passwordConfirm } = req.body

    // 2. Check existing email
    const existingUser = await User.findOne({ email })

    if (existingUser) {
      return res.status(409).json({
        status: 'fail',
        message: 'Email already registered.',
        code: 'EMAIL_ALREADY_REGISTERED',
      })
    }

    //  3. Generate Email OTP
    const emailOtp = generateOtp(6)
    const emailOtpExpires = Date.now() + 3 * 60 * 1000
    const emailOtpCount = 1

    // 4. Create user
    const user = await User.create({  email,  password,  passwordConfirm,  role: 'user' , emailOtpExpires, emailVerification: emailOtp , emailCount: emailOtpCount })

    // 6. Send Email OTP
    await sendEmail({
        to: user.email,
        toName: user.name,
        subject: 'Verify your Heliopause account',
        text: `Hello ${user.name},\n\nYour verification code is ${emailOtp}. It expires in 3 minutes.\n\nIf you did not sign up, you can ignore this email.\n\nThe Heliopause Team`,
        html: `
          <p>Hello ${user.name},</p>
          <p>Your verification code is <strong>${emailOtp}</strong>. It expires in 3 minutes.</p>
          <p>If you did not sign up, you can ignore this email.</p>
          <p>The Heliopause Team</p>`,
      })


    // 4. Send response
    return res.status(201).json({
      status: 'success',
      message: 'Registration successful.',
    })
  } catch (err) {
    console.log(err)
    res.status(404).json({
      status: err.status,
      message: err.message,
      code: err.code,
    })
  }
}

// Email Verification
exports.emailVerification = async (req, res, next) => {
  try {
    const { email, emailOtp , deviceInfo } = req.body

    // 1. Find user by email
    const user = await User.findOne({ email }).select('+emailVerification +emailOtpExpires +emailVerified')

    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found.',
        code: 'USER_NOT_FOUND',
      })
    }

    // 2. Check if OTP is valid and not expired
    if (user.emailVerification !== String(emailOtp) || user.emailOtpExpires < Date.now()) {
      user.emailCount = 1
      await user.save({ validateBeforeSave: false })
      return res.status(400).json({ 
        status: 'fail', 
        message: 'Invalid or expired OTP.', 
        code: 'INVALID_OR_EXPIRED_OTP' 
      })
    }

    // Check if email is already verified
    if (user.emailVerified) {
      return res.status(400).json({
        status: 'fail',
        message: 'Email is already verified.',
        code: 'EMAIL_ALREADY_VERIFIED',
      })
    }

    // 5. Update device information
    if (deviceInfo) {
      user.deviceInfo = {
        timeZone: deviceInfo.timeZone || null,
        appVersion: deviceInfo.appVersion || null,
        platform: deviceInfo.platform || null,
        osVersion: deviceInfo.osVersion || null,
        model: deviceInfo.model || null,
        operatingSystem: deviceInfo.operatingSystem || null,
        deviceToken: deviceInfo.deviceToken || null,
      }
    }

    // 3. Mark email as verified
    user.emailVerified = true
    await user.save()

    // 4. Generate JWT
    const token = signToken(user?._id)

    // 5. Set JWT cookie
    res.cookie('jwt', token, cookieOptions())

    // 4. Send response
    return res.status(200).json({
      status: 'success',
      message: 'Email verified successfully.',
      token,
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          emailVerified: user.emailVerified,
        },
      },
    })
  } catch (err) {
    console.log(err)
    res.status(404).json({
      status: err.status,
      message: err.message,
      code: err.code,
    })
  }
}

// Resend Email OTP
exports.resendEmailOtp = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email }).select('+emailCount');

    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found.',
        code: 'USER_NOT_FOUND',
      });
    }

    const now = new Date();

    // Check if 5 OTP attempts are consumed
    if (user.emailCount >= 5) {

      // Check whether reset time has passed
      if (now < user.emailOtpExpires) {
        return res.status(429).json({
          status: 'fail',
          message: 'Too many requests. Try again later.',
          code: 'TOO_MANY_REQUESTS',
          resetAt: user.emailOtpExpires,
        });
      }

      // Reset OTP count after reset time
      user.emailCount = 0;
    }

    // Generate new OTP
    const emailOtp = generateOtp(6);
    user.emailVerification = emailOtp;
    user.emailOtpExpires = Date.now() + 3 * 60 * 1000;
    user.emailCount += 1;

    // If fifth OTP is generated, set next reset to 12 PM IST
    if (user.emailCount >= 5) {
      const resetTime = new Date();

      // Convert current time to IST
      const istTime = new Date(resetTime.getTime() + 5.5 * 60 * 60 * 1000);
      istTime.setUTCHours(12, 0, 0, 0);

      // If already past 12 PM, reset tomorrow
      if (new Date(resetTime.getTime() + 5.5 * 60 * 60 * 1000) >= istTime) {
        istTime.setUTCDate(istTime.getUTCDate() + 1);
      }

      // Store reset timestamp in UTC
      user.emailOtpExpires = new Date(
        istTime.getTime() - 5.5 * 60 * 60 * 1000
      );
    }

    await user.save({ validateBeforeSave: false });

    await sendEmail({
      to: user.email,
      toName: user.name,
      subject: 'Verify your Heliopause account',
      text: `Hello ${user.name},\n\nYour verification code is ${emailOtp}. It expires in 3 minutes.`,
      html: `<p>Hello ${user.name},</p><p>Your verification code is <strong>${emailOtp}</strong>. It expires in 3 minutes.</p>`,
    });

    return res.status(200).json({
      status: 'success',
      message: 'Email OTP resent successfully.',
    });

  } catch (err) {
    console.error(err);

    return res.status(500).json({
      status: 'error',
      message: 'Could not resend the code.',
      code: 'EMAIL_RESEND_FAILED',
    });
  }
};

// Reset Password
exports.resetPassword = async (req, res) => {
  try {
    const { email, password, passwordConfirm } = req.body

    // 1. Find user by email
    const user = await User.findOne({ email })

    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found.',
        code: 'USER_NOT_FOUND'
      })
    }

    // 2. Update password
    user.password = password
    user.passwordConfirm = passwordConfirm
    user.passwordChangedAt = new Date(Date.now() - 1000)
    await user.save()

    // 3. Send response
    return res.status(200).json({
      status: 'success',
      message: 'Password reset successfully.',
    })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ 
      status: 'error', 
      message: 'Could not reset the password.', 
      code: 'PASSWORD_RESET_FAILED'
    })
  }
}

// Login
exports.login = async (req, res, next) => {
  try {
    const { email, password, deviceInfo } = req.body

    // 1. Validate email and password
    if (!email || !password) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please provide email and password.',
        code: 'INVALID_INPUT',
      })
    }

    // 2. Find user
    const user = await User.findOne({ email }).select('+password')

    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found.',
        code: 'USER_NOT_FOUND',
      })
    }

    // 3. Check password
    if (!(await user.correctPassword(password, user.password))) {
      return res.status(401).json({
        status: 'fail',
        message: 'Incorrect email or password.',
        code: 'INCORRECT_CREDENTIALS',
      })
    }

    // 4. Check email verification
    if (!user.emailVerified) {
      return res.status(403).json({
        status: 'fail',
        message: 'Email is not verified.',
        code: 'EMAIL_NOT_VERIFIED',
      })
    }

    // 5. Update device information
    if (deviceInfo) {
      user.deviceInfo = {
        timeZone: deviceInfo.timeZone || null,
        appVersion: deviceInfo.appVersion || null,
        platform: deviceInfo.platform || null,
        osVersion: deviceInfo.osVersion || null,
        model: deviceInfo.model || null,
        operatingSystem: deviceInfo.operatingSystem || null,
        deviceToken: deviceInfo.deviceToken || null,
      }
    }

    // 6. Update last login
    user.lastLoginAt = new Date()
    await user.save({ validateBeforeSave: false })

    // 7. Generate JWT
    const token = signToken(user._id)

    // 8. Set cookie
    res.cookie('jwt', token, cookieOptions())

    // 9. Response
    return res.status(200).json({
      status: 'success',
      message: 'Login successful.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        deviceInfo: user.deviceInfo,
      },
    })
  } catch (err) {
    console.log(err)
    return res.status(500).json({
      status: 'error',
      message: err.message,
      code: err.code,
    })
  }
}

// Mobile Signup
exports.mobileSignup = async (req, res, next) => {
  try {
    const { mobileNo } = req.body

    // 1. Validate mobile number
    if (!mobileNo) {
      return res.status(400).json({
        status: 'fail',
        message: 'Mobile number is required.',
      })
    }

    const formattedMobileNo = mobileNo.replace(/\D/g, '')

    // 2. Check existing mobile number
    const existingUser = await User.findOne({ mobileNo: formattedMobileNo })

    if (existingUser) {
      return res.status(409).json({
        status: 'fail',
        message: 'Mobile number already registered.',
        code: 'MOBILE_ALREADY_REGISTERED',
      })
    }

    // 3. Send OTP
    const otpResponse = await sendMobileOtp(formattedMobileNo.slice(2))

    // 4. Create user
     await User.create({
      mobileNo: formattedMobileNo,
      role: 'user',
      mobileVerification: otpResponse?.otp,
      mobileOtpExpires: new Date(otpResponse?.response?.data?.expires_at?.replace(/\s+/g, '')),
      smsCount: 1,
      otpId: otpResponse?.response?.data?.otp_id,
    })

    // 5. Send response
    return res.status(201).json({
      status: 'success',
      message: 'Mobile registration successful.',
    })
  } catch (err) {
    console.log(err)
    return res.status(500).json({
      status: 'error',
      message: err.message,
      code: err.code,
    })
  }
}

// Verify Mobile OTP
exports.verifyMobileOtp = async (req, res, next) => {
  try {
    const { mobileNo, mobileOtp , deviceInfo } = req.body

    // 1. Validate input
    if (!mobileNo || !mobileOtp) {
      return res.status(400).json({
        status: 'fail',
        message: 'Mobile number and OTP are required.',
        code: 'INVALID_INPUT',
      })
    }

    const formattedMobileNo = mobileNo.replace(/\D/g, '')

    // 2. Find user by mobile number
    const user = await User.findOne({ mobileNo: formattedMobileNo }).select(
      '+mobileVerification +mobileOtpExpires +mobileVerified +otpId'
    )

    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found.',
        code: 'USER_NOT_FOUND',
      })
    }

    // 3. Check if OTP is valid and not expired
    if (user.mobileVerification !== String(mobileOtp) || user.mobileOtpExpires < Date.now()) {
      await user.save({ validateBeforeSave: false })
      return res.status(400).json({
        status: 'fail',
        message: 'Invalid or expired OTP.',
        code: 'INVALID_OR_EXPIRED_OTP',
      })
    }

    // Check if mobile is already verified
    if (user?.mobileVerified) {
      return res.status(400).json({
        status: 'fail',
        message: 'Mobile number is already verified.',
        code: 'MOBILE_ALREADY_VERIFIED',
      })
    }

    const otpVerificationResponse = await verifyMobileOtp(user.otpId, mobileOtp)

    if (!otpVerificationResponse?.success) {
      return res.status(400).json({
        status: 'fail',
        message: 'OTP verification failed.',
        code: 'OTP_VERIFICATION_FAILED',
      })
    }
    

    // 4. Mark mobile as verified
    user.mobileVerified = true
    await user.save()

    // 5. Generate JWT
    const token = signToken(user._id)

    // 6. Set JWT cookie
    res.cookie('jwt', token, cookieOptions())

    // 7. Send response
    return res.status(200).json({
      status: 'success',
      message: 'Mobile number verified successfully.',
      token,
      data: {
        user: {
          id: user._id,
          name: user.name,
          mobileNo: user.mobileNo,
          role: user.role,
          mobileVerified: user.mobileVerified,
        },
      },
    })
  } catch (err) {
    console.log(err)
    return res.status(500).json({
      status: 'error',
      message: err.message,
      code: err.code,
    })
  }
}

// Reset Mobile OTP
exports.resetMobileOtp = async (req, res) => {
  try {
    const { mobileNo } = req.body

    // 1. Find user by mobile number
    const user = await User.findOne({ mobileNo })

    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found.',
        code: 'USER_NOT_FOUND',
      })
    }

    // 2. Send new OTP
    const otpResponse = await sendMobileOtp(mobileNo.slice(2))

    // 3. Update user with new OTP details
    user.mobileVerification = otpResponse?.otp
    user.mobileOtpExpires = new Date(otpResponse?.response?.data?.expires_at?.replace(/\s+/g, ''))
    user.smsCount += 1
    user.otpId = otpResponse?.response?.data?.otp_id
    await user.save({ validateBeforeSave: false })

    // 4. Send response
    return res.status(200).json({
      status: 'success',
      message: 'Mobile OTP reset successfully.',
    })
  } catch (err) {
    console.error(err)
    return res.status(500).json({
      status: 'error',
      message: 'Could not reset the mobile OTP.',
      code: 'MOBILE_OTP_RESET_FAILED',
    })
  }
}

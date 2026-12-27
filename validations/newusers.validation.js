const Joi = require('joi')

// Common validation rules
const name = Joi.string().trim().min(2).max(50)
const email = Joi.string().trim().lowercase().email().max(254)
const mobileNo = Joi.string().trim().pattern(/^\+?91[6-9]\d{9}$/).messages({
    'string.pattern.base': 'Please enter a valid mobile number.',
  })
const password = Joi.string().min(8).max(64)
const emailVerification = Joi.string().pattern(/^\d{6}$/).messages({
    'string.pattern.base': 'OTP must contain 6 digits',
  })
const mobileVerification = Joi.string().pattern(/^\d{6}$/).messages({
    'string.pattern.base': 'OTP must contain 6 digits',
  })

// Email Signup Validation
const signup = Joi.object({
  email: email,
  password: password.required(),
  passwordConfirm: Joi.string().valid(Joi.ref('password')).required().messages({
    'any.only': 'Password and confirm password must match',
  }),
})

// Email Login Validation
const login = Joi.object({
  email: email,
  password: Joi.string().required(),
  deviceInfo: Joi.object({
    timeZone: Joi.string().allow(null).default(null),
    appVersion: Joi.string().allow(null).default(null),
    platform: Joi.string().allow(null).default(null),
    osVersion: Joi.string().allow(null).default(null),
    model: Joi.string().allow(null).default(null),
    operatingSystem: Joi.string().allow(null).default(null),
    deviceToken: Joi.string().allow(null).default(null),
  }).optional(),
}).and('email', 'password').messages({
    'object.missing': 'Please provide email',
    'object.xor': 'Provide either email or mobile number, not both',
  });

// Verify Email OTP Validation
const verifyEmailOtp = Joi.object({
  email: email.required(),
  emailOtp: emailVerification.required(),
  deviceInfo: Joi.object({
    timeZone: Joi.string().allow(null).default(null),
    appVersion: Joi.string().allow(null).default(null),
    platform: Joi.string().allow(null).default(null),
    osVersion: Joi.string().allow(null).default(null),
    model: Joi.string().allow(null).default(null),
    operatingSystem: Joi.string().allow(null).default(null),
    deviceToken: Joi.string().allow(null).default(null),
  }).optional(),
})

// Resend Email OTP Validation
const resendEmailOtp = Joi.object({
  email: email,
})

// Reset Password Validation
const resetPassword = Joi.object({
  email: email.required(),
  password: password.required(),
  passwordConfirm: Joi.string().valid(Joi.ref('password')).required().messages({
    'any.only': 'Password and confirm password must match',
  }),
})

// Mobile Signup Validation
const mobileSignup = Joi.object({
  mobileNo: mobileNo.required(),
})

// Mobile Verify OTP Validation
const verifyMobileOtp = Joi.object({
  mobileNo: mobileNo.required(),
  mobileOtp: mobileVerification.required(),
  deviceInfo: Joi.object({
    timeZone: Joi.string().allow(null).default(null),
    appVersion: Joi.string().allow(null).default(null),
    platform: Joi.string().allow(null).default(null),
    osVersion: Joi.string().allow(null).default(null),
    model: Joi.string().allow(null).default(null),
    operatingSystem: Joi.string().allow(null).default(null),
    deviceToken: Joi.string().allow(null).default(null),
  }).optional(),
})  

// Mobile Login Validation
const mobileLogin = Joi.object({
  mobileNo: mobileNo.required(),
})

module.exports = { signup, login, verifyEmailOtp, resetPassword, resendEmailOtp, mobileSignup, verifyMobileOtp, mobileLogin }

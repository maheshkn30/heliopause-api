const Joi = require('joi')

// Common validation rules
const name = Joi.string().trim().min(2).max(50)
const email = Joi.string().trim().lowercase().email().max(254)
const mobileNo = Joi.string()
  .trim()
  .pattern(/^\+[1-9]\d{6,14}$/)
  .messages({
    'string.pattern.base': 'Phone number must be in E.164 format (e.g. +919876543210)',
  })

const password = Joi.string().min(8).max(64)
const otp = Joi.string()
  .pattern(/^\d{4,6}$/)
  .messages({
    'string.pattern.base': 'OTP must contain 4 to 6 digits',
  })

const signup = Joi.object({
  name: name.required(),
  email: email,
  mobileNo: mobileNo,
  password: password.required(),
  passwordConfirm: Joi.string().valid(Joi.ref('password')).required().messages({
    'any.only': 'Password and confirm password must match',
  }),
})
  .or('email', 'mobileNo')
  .messages({
    'object.missing': 'Email or mobile number is required',
  })

const login = Joi.object({
  email: email,
  mobileNo: mobileNo,
  password: Joi.string().required(),
})
  .xor('email', 'mobileNo')
  .messages({
    'object.missing': 'Please provide email or mobile number',
    'object.xor': 'Provide either email or mobile number, not both',
  })

const verifyEmailOtp = Joi.object({
  email: email.required(),
  emailOtp: otp.required(),
})

const verifyMobileOtp = Joi.object({
  mobileNo: mobileNo.required(),
  otp: otp.required(),
})

const forgotPassword = Joi.object({
  email: email,
})

const resetPassword = Joi.object({
  password: password.required(),
  passwordConfirm: Joi.string().valid(Joi.ref('password')).required().messages({
    'any.only': 'Password and confirm password must match',
  }),
})

const updateProfile = Joi.object({
  name: name,
  profilePic: Joi.string().trim().max(2048),
  email: email,
  mobileNo: mobileNo,
}).min(1)

module.exports = {
  signup,
  login,
  verifyEmailOtp,
  verifyMobileOtp,
  forgotPassword,
  resetPassword,
  updateProfile,
}

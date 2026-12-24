const Joi = require('joi')

// Common validation rules
const name = Joi.string().trim().min(2).max(50)
const email = Joi.string().trim().lowercase().email().max(254)
const mobileNo = Joi.string().trim().pattern(/^\+[1-9]\d{6,14}$/).messages({
    'string.pattern.base': 'Phone number must be in E.164 format (e.g. +919876543210)',
  })
const password = Joi.string().min(8).max(64)
const emailVerification = Joi.string().pattern(/^\d{4,6}$/).messages({
    'string.pattern.base': 'OTP must contain 4 to 6 digits',
  })
const mobileVerification = Joi.string().pattern(/^\d{4,6}$/).messages({
    'string.pattern.base': 'OTP must contain 4 to 6 digits',
  })

// Email Signup Validation
const signup = Joi.object({
  email: email,
  password: password.required(),
  passwordConfirm: Joi.string().valid(Joi.ref('password')).required().messages({
    'any.only': 'Password and confirm password must match',
  }),
}).or('email', 'mobileNo').messages({
    'object.missing': 'Email or mobile number is required',
  })

// Login Validation 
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

module.exports = { signup, login, verifyEmailOtp, resetPassword, resendEmailOtp }

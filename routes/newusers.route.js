const express = require('express')
const router = express.Router()

const validate = require('../middlewares/validation')
const authValidator = require('../validations/newusers.validation')
const authController = require('../controllers/newusers.controlller')

// Email Auth
router.post('/auth/email/signup/v1', validate(authValidator.signup), authController.signup)
router.post('/auth/email/verify/v1', validate(authValidator.verifyEmailOtp), authController.emailVerification)
router.post('/auth/email/resend-otp/v1', validate(authValidator.resendEmailOtp), authController.resendEmailOtp)
router.post('/auth/email/reset-password/v1', validate(authValidator.resetPassword), authController.resetPassword)
router.post('/auth/email/login/v1', validate(authValidator.login), authController.login)

// Mobile Auth
router.post('/auth/mobile/signup/v1', validate(authValidator.mobileSignup), authController.mobileSignup)
router.post('/auth/mobile/verify/v1', validate(authValidator.verifyMobileOtp), authController.verifyMobileOtp)
router.post('/auth/mobile/reset-otp/v1', validate(authValidator.resetMobileOtp), authController.resetMobileOtp)
module.exports = router

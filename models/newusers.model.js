const crypto = require('crypto')
const mongoose = require('mongoose')
const validator = require('validator')
const bcrypt = require('bcryptjs')

const E164 = /^\+[1-9]\d{6,14}$/

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      trim: true,
      maxlength: 50,
      minlength: 2,
      required: [true, 'A user must have a name'],
    },

    profilePic: {
      type: String,
      default: 'default.jpeg',
    },

    email: {
      type: String,
      trim: true,
      maxlength: 254,
      unique: true,
      lowercase: true,
      validate: { validator: (v) => validator.isEmail(v), message: 'Invalid email address' },
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    emailOtp: {
      type: String,
      select: false,
    },

    mobileNo: {
      type: String,
      trim: true,
      validate: { validator: (v) => E164.test(v), message: 'Phone must be in E.164 format' },
    },
    mobileVerified: {
      type: Boolean,
      default: false,
    },

    otp: {
      type: String,
      select: false,
    },
    otpExpires: {
      type: Date,
      select: false,
    },
    smsCount: {
      type: Number,
      default: 0,
      select: false,
    },
    otpId: {
      type: String,
      unique: true,
    },

    role: {
      type: String,
      enum: ['user', 'admin', 'guide', 'lead-guide'],
      default: 'user',
    },

    password: {
      type: String,
      minlength: [8, 'Password must be at least 8 characters'],
      maxlength: [64, 'Password is too long'],
      select: false,
    },
    passwordConfirm: {
      type: String,
      // Confirm  validation
      validate: {
        // Only validate for Create and Save
        validator: function (el) {
          return el === this.password
        },
        message: 'Password are not Same!',
      },
    },

    isactive: {
      type: Boolean,
      default: true,
      select: false,
    },
    accountDeleted: {
      type: Boolean,
      default: false,
      select: false,
    },
    accountDeletedAt: {
      type: Date,
      select: false,
    },

    passwordChangedAt: Date,
    lastLoginAt: Date,
  },
  {
    timestamps: true,
    toJSON: {
      transform: function (doc, ret) {
        delete ret.password
        delete ret.passwordConfirm
        delete ret.otp
        return ret
      },
    },

    toObject: {
      transform: function (doc, ret) {
        delete ret.password
        delete ret.passwordConfirm
        delete ret.otp
        return ret
      },
    },
  }
)

// ======
// Unique only when the field exists
userSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: {
      email: { $type: 'string' },
    },
  }
)

// Unique mobile number index
userSchema.index(
  { mobileNo: 1 },
  {
    unique: true,
    partialFilterExpression: {
      mobileNo: { $type: 'string' },
    },
  }
)

// Email or Mobile Number Validation
userSchema.pre('validate', function (next) {
  if (!this.email && !this.mobileNo) {
    this.invalidate('email', 'Either email or mobile number is required')
  }

  next()
})

// Password Hashing
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next()

  // Hash the password with cost of 12
  this.password = await bcrypt.hash(this.password, 12)
  this.passwordConfirm = undefined
  next()
})

// Login Passwords Check with Hash Brcypt
userSchema.methods.correctPassword = async function (candidatePassword, userPassword) {
  return await bcrypt.compare(candidatePassword, userPassword)
}

// Protected Routes
// Chechking the user Changed the password after the token was issued
userSchema.methods.changedPasswordAfter = function (JWTTimeStamp) {
  if (this.passwordChangedAt) {
    const changedTimeStamp = parseInt(this.passwordChangedAt.getTime() / 1000, 10)
    console.log(this.passwordChangedAt, JWTTimeStamp)
    return JWTTimeStamp < changedTimeStamp
  }

  // False means not changed
  return false
}

// Forgot Password
userSchema.methods.generateResetPasswordToken = function () {
  const resetToken = crypto.randomBytes(32).toString('hex')

  this.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex')

  console.log({ resetToken }, this.passwordResetToken)

  this.passwordExpriesToken = Date.now() + 10 * 60 * 1000

  return resetToken
}

// Reset Password
userSchema.pre('save', function (next) {
  if (!this.isModified('password') || this.isNew) return next()

  this.passwordChangedAt = Date.now() - 1000
  next()
})

// Hide inactive/deleted users, with an explicit opt-out: User.find().setOptions({ includeInactive: true })
userSchema.pre(/^find/, function () {
  if (this.getOptions().includeInactive) return
  this.where({ isactive: { $ne: false }, accountDeleted: { $ne: true } })
})

const User = mongoose.model('newusers', userSchema)
module.exports = User

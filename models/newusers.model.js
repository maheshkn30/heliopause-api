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
      default: null,
    },

    email: {
      type: String,
      trim: true,
      maxlength: 254,
      lowercase: true,
      validate: { validator: (v) => validator.isEmail(v), message: 'Invalid email address' },
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerification: {
      type: String,
      select: false,
    },
    emailOtpExpires: {
    type: Date,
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
    mobileVerification: {
      type: String,
      select: false,
    },
    mobileOtpExpires: {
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
      sparse: true,
      select: false,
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
      required: function () {
        return this.isNew || this.isModified('password')
      },
      validate: {
        validator: function (value) {
          return value === this.password
        },
        message: 'Passwords do not match!',
      },
  },
    passwordChangedAt: Date,
    passwordResetToken: {
      type: String,
      select: false,
    },
    passwordResetExpires: {
      type: Date,
      select: false,
    },

    isDeactivated: {
      type: Boolean,
      default: false,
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

    lastLoginAt: Date,
  },
  {
    timestamps: true,
    toJSON: {
      transform: function (doc, ret) {
        delete ret.password
        delete ret.passwordConfirm
        delete ret.mobileVerification
        delete ret.emailVerification
        delete ret.passwordResetToken
        delete ret.passwordResetExpires
        return ret
      },
    },

    toObject: {
      transform: function (doc, ret) {
        delete ret.password
        delete ret.passwordConfirm
        delete ret.mobileVerification
        delete ret.emailVerification
        delete ret.passwordResetToken
        delete ret.passwordResetExpires
        return ret
      },
    },
  }
)

// Unique only when the field exists
// Email: unique among non-deleted accounts
userSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: {
      email: { $type: 'string' },
      accountDeleted: false,
    },
    name: 'unique_active_email',
  }
)

// Mobile: unique among non-deleted accounts
userSchema.index(
  { mobileNo: 1 },
  {
    unique: true,
    partialFilterExpression: {
      mobileNo: { $type: 'string' },
      accountDeleted: false,
    },
    name: 'unique_active_mobile',
  }
)

// Require email or mobile number
userSchema.pre('validate', function () {
  if (!this.email && !this.mobileNo) {
    this.invalidate('email', 'Either email or mobile number is required')
  }
})

// Hash password
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return
  this.password = await bcrypt.hash(this.password, 12)
  this.passwordConfirm = undefined
})

// Track password change time (not on new users)
userSchema.pre('save', function () {
  if (!this.isModified('password') || this.isNew) return

  this.passwordChangedAt = new Date(Date.now() - 1000)
})

// Hide inactive/deleted users.
// Opt out with: User.find().setOptions({ includeInactive: true })
userSchema.pre(['updateOne', 'updateMany'], function () {
  if (this.getOptions().includeInactive) return

  this.where({
    isDeactivated: { $ne: true },
    accountDeleted: { $ne: true },
  })
})

// Match candidate password with hashed password
userSchema.methods.correctPassword = async function (candidatePassword, userPassword) {
  return  bcrypt.compare(candidatePassword, userPassword)
}

// True if the password was changed after the JWT was issued
userSchema.methods.changedPasswordAfter = function (JWTTimeStamp) {
  if (this.passwordChangedAt) {
    const changedTimeStamp = parseInt(this.passwordChangedAt.getTime() / 1000, 10)
    return JWTTimeStamp < changedTimeStamp
  }
  return false
}

// Returns the plain token (to email); stores only the hash
userSchema.methods.generateResetPasswordToken = function () {
  const resetToken = crypto.randomBytes(32).toString('hex')

  this.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex')
  this.passwordResetExpires = Date.now() + 10 * 60 * 1000

  return resetToken
}

const User = mongoose.model('newusers', userSchema)
module.exports = User

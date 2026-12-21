const validate = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  })

  if (error) {
    return res.status(400).json({
      status: 'fail',
      message: 'Validation failed',
      errors: error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message.replace(/"/g, ''),
      })),
    })
  }

  req.body = value
  next()
}

module.exports = validate

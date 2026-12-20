require('dotenv').config({ quiet: true })
const express = require('express')
const mongoose = require('mongoose')
const globalError = require('./middlewares/global.error')

// Express is a function, so we call it to create an application instance.
const app = express()

// Middleware to parse incoming JSON request bodies.
app.use(express.json())

const PORT = process.env.PORT || 3000

// * Connection to DataBase
mongoose
  .connect(process.env.MONGODB_URI)
  .then(function () {
    console.log('🟢 DB: Database connected successfully!')
  })
  .catch((err) => console.error('🚨 DB: Database connection failed!', err))

// *Auth Routes
const userRouter = require('./routes/newusers.route')
app.use('/', userRouter)

// * Health Check
app.get('/health', async (req, res) => {
  try {
    const isDatabaseConnected = mongoose.connection.readyState === 1

    if (!isDatabaseConnected) {
      throw new Error('Database connection unavailable')
    }

    return res.status(200).json({
      status: 'success',
      message: 'HelioPause server is running 🚀',
      database: 'connected',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    return res.status(503).json({
      status: 'error',
      message: error.message,
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    })
  }
})

// * Unhandled Routes(404)
app.use((req, res) => {
  res.status(404).json({
    status: 'Failed',
    message: 'This URL is not a part of this server!! 💣',
  })
})

// * Global Error
app.use(globalError)

const server = app.listen(PORT, function () {
  console.log(`🚀 HelioPause API server is running on port : ${PORT}`)
  console.log(`🌍 Environment: ${process.env.NODE_ENV}`)
  console.log('✅ Server started successfully!')
})

// * Unhandled Rejections
process.on('unhandledRejection', function (err) {
  console.error('❌ UNHANDLED REJECTION! Shutting down...')
  console.log(err.name, err.message)
  server.close(function () {
    process.exit(1)
  })
})

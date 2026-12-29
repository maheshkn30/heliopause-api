require('dotenv').config({ quiet: true })
const express = require('express')
const mongoose = require('mongoose')
const cors = require('cors')
const helmet = require('helmet')
const xss = require('xss-clean')
const hpp = require('hpp')
const rateLimit = require('express-rate-limit')
const globalError = require('./middlewares/global.error')

// Express is a function, so we call it to create an application instance.
const app = express()

// Middleware to parse incoming JSON request bodies.
app.use(express.json())

// Middleware to set various HTTP headers for security.
app.use(helmet())

// Middleware to sanitize user input and prevent XSS attacks.
app.use(xss())

// Middleware to prevent HTTP Parameter Pollution attacks.
app.use(hpp())

// Middleware to trust the first proxy in front of the server.
app.set('trust proxy', 1);

const PORT = process.env.PORT || 3000

// *  CORS (Cross-Origin Resource Sharing) issues.
const corsOptions = {
  origin: process.env.ALLOWED_ORIGIN || '*',
  optionsSuccessStatus: 200,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));

// * Connection to DataBase
mongoose
  .connect(process.env.MONGODB_URI)
  .then(function () {
    console.log('🟢 DB: Database connected successfully!')
  })
  .catch((err) => console.error('🚨 DB: Database connection failed!', err))

// * Rate Limiting
const limiter = rateLimit({
  max: 50, // Limit each IP to 50 requests per windowMs
  windowMs: 15 * 60 * 1000, // 15 minutes
  message: 'Too many requests from this IP, please try again later.',
});

app.use(limiter)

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

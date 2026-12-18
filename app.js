require('dotenv').config({ quiet: true })
const express = require('express')
const mongoose = require('mongoose')

// Express is a function, so we call it to create an application instance.
const app = express()

// Middleware to parse incoming JSON request bodies.
app.use(express.json())

const PORT = process.env.PORT || 3000

// * Connecting to DataBase
mongoose
  .connect(process.env.MONGODB_URI)
  .then(function () {
    console.log('🟢 DB: Database connected successfully!')
  })
  .catch((err) => console.error('❌ DB: Database connection failed!', err))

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

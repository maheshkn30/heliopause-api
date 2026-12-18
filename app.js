const http = require('http')

const server = http.createServer((req, res) => {
  res.end('Hello World')
})

const PORT = process.env.PORT || 3000

server.listen(PORT, () => {
  console.log(`🚀 HelioPause API server is running on port : ${PORT}`)
  console.log(`🌍 Environment: ${process.env.NODE_ENV}`)
  console.log('✅ Server started successfully!')
})

import express from 'express';
import cors from 'cors';
// Create the Express app
const app = express();

// A middleware to allow the app to parse JSON
app.use(express.json());
//common middleware
app.use((req, res, next) => 
{
  try {
    const date = new Date();
  console.log(`New Task Done at ${date.toLocaleTimeString()}`);
  next(); 
  } catch (error) {
    throw new error(error)
  }
  
});

//cors middleware
app.use(cors())



// A simple test route to make sure everything is working
app.get('/', (req, res) => {
  res.send('Hello from smartEdu Backend!');
});

// Export the app so index.js can use it
export default app;
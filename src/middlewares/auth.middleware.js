import jwt from "jsonwebtoken"
import User from "../models/user.model.js";

export const userAuthMiddleware =async (req,res,next)=>
{
   try {
    let token;

    // 1. Check for the token in the header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      res.status(401); // Set status for the error handler
      throw new Error('Not authorized, no token provided.');
    }

    // 2. Verify the token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // 3. Find the user from the token's ID
    req.user = await User.findById(decoded.id).select('-password');

    if (!req.user) {
        res.status(401);
        throw new Error('Not authorized, user not found.');
    }
    
    // If everything is successful, move to the next step
    next();

  } 
  catch (error) 
  {
    // 4. If any step above fails, catch the error and pass it on
    next(error);
  }
}


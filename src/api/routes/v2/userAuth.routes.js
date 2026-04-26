import express from 'express';
import upload from '../../../middlewares/multer.middleware.js'; // Import Multer
import { getMyProfile, userLogin,userSignUp } from '../../controllers/v2/userAuth.controller.js';
import { userAuthMiddleware } from '../../../middlewares/auth.middleware.js';

const userAuthRoutes = express.Router();

userAuthRoutes.post('/register', upload.single('profilePic'), userSignUp);
userAuthRoutes.get('test', (req,res)=>{
    res.send("User Auth route working fine")
});
userAuthRoutes.post('/login', userLogin);

//Get current User's profile
userAuthRoutes.get('/me',userAuthMiddleware, getMyProfile);


export default userAuthRoutes;
import User from "../../../models/user.model.js"
import bcrypt from "bcrypt"
import {generateToken,imagekit}  from "../../../config/index.js"

export const userSignUp = async (req, res, next) => {
  console.log("Received signup request with file");
  const { name, email, password, dob, location,phoneNumber,college,yearOfStudy,semester,domain,branch } = req.body;
  const profilePicFile = req.file; // From Multer middleware
  console.log("REQ BODY:", req.body);
  console.log("REQ FILE:", req.file);


  try {
    // 1. Check if user already exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      // Use 409 Conflict for existing resources
      return res.status(409).json({ message: 'User with this email already exists.' });
    }

    // 2. Initialize profile picture URL
    let profilePicUrl;

    // 3. Upload to ImageKit ONLY if a file is provided
    if (profilePicFile) {
      const imageUploadResponse = await imagekit.upload({
        file: profilePicFile.buffer,
        fileName: `${name}-${Date.now()}`, // Unique filename
        folder: '/profile_pictures'
      });
      profilePicUrl = imageUploadResponse.url;
    }

    // 4. Hash the password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 5. Create the new user object
    const newUserPayload = {
      name,
      email,
      password: hashedPassword,
      dob,
      location,
      phoneNumber,
      college,
      yearOfStudy,
      semester,
      domain,
      branch
    };

    // 6. Add the profile picture URL to the payload ONLY if it exists
    // If not, the default from your model will be used automatically
    if (profilePicUrl) {
      newUserPayload.profilePic = profilePicUrl;
    }

    const user = await User.create(newUserPayload);

    // 7. Generate JWT and send response
    res.status(201).json({
      message: 'User registered successfully!',
      token: generateToken(user._id),
    });

  } catch (error) {
    // 8. Pass any errors (like validation errors from Mongoose) to the central handler
    next(error);
  }
};


export const userLogin = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Please provide your email and password" });
    }

    // Find user with password
    const user = await User.findOne({ email }).select("+password");

    // Validate user + password
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // Generate JWT
    const token = generateToken(user._id);

    // Return user without password
    const safeUser = {
      _id: user._id,
      name: user.name,
      email: user.email,
      phoneNumber: user.phoneNumber,
      dob: user.dob,
      location: user.location,
      profilePic: user.profilePic,
    };

    // Response
    res.status(200).json({
      success: true,
      message: `Welcome back, ${user.name}!`,
      token: token,
      user: safeUser,
      role: "user"
    });

  } catch (error) {
    next(error);
  }
};




export const getMyProfile = async (req, res, next) => {
  try {
    // The 'protect' middleware has already fetched the user and attached it to req.user
    // We just need to find it again to ensure we have the latest data
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }
    
    res.status(200).json({
      success: true,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        dob: user.dob,
        location: user.location,
        phoneNumber: user.phoneNumber,
        profilePic: user.profilePic,
      },
    });
  } catch (error) {
    next(error);
  }
};




export const userLogout = async (req,res)=>
{
  try 
  {
    
  } 
  catch (error) 
  {
    
  }
}
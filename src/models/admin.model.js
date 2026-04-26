import mongoose from "mongoose";

const adminSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Name is a required field."],
    trim: true,
    minlength: 3,
    maxlength: 50,
  },
  email: {
    type: String,
    required: [true, "Email is a required field."],
    trim: true,
    unique: true,
    lowercase: true,
    match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please fill a valid email address'],
  },
  password: {
    type: String,
    required: [true, "Password is a required field."],
    minlength: 8, // Admin passwords should have a higher minimum length
    select: false, // Hide password from query results by default
  }
}, 
{
  timestamps: true
});


const Admin = mongoose.model('Admin', adminSchema);

export default Admin;
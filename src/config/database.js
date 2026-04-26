import mongoose from "mongoose";
mongoose.set("strictQuery", false);

export const connectDB = async () => {
  try {
    const connect=await mongoose.connect(`${process.env.MONGODB_URL}`, {family: 4});
    console.log("Connected to MongoDB");
  } catch (error) {
    console.error("Error connecting to MongoDB:", error);
    process.exit(1); // Exit the process with failure
  }
};

export default connectDB;
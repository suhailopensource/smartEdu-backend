import jwt from "jsonwebtoken";

// Reusable function to generate a JWT for users
export const generateToken = (id) => {
  // We only need the user's ID in the token payload.
  // The role can be fetched from the DB when needed for security.
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: '30d', // A long expiray for user convenience
});
};
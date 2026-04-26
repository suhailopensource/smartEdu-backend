import bcrypt from 'bcryptjs';
import Admin from '../../../models/admin.model.js';
import { generateToken } from '../../../config/generateToken.js';

const loginAdmin = async (req, res) => {
    const { email, password } = req.body;
    try {
        const admin = await Admin.findOne({ email }).select('+password');

        if (!admin) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }
        console.log("DB EMAIL:", admin.email);
        console.log("DB HASH:", admin.password);
        console.log("COMPARE RESULT:", await bcrypt.compare(password, admin.password));

        const isMatch = await bcrypt.compare(password, admin.password);

        if (isMatch) {
            res.json({
                _id: admin._id,
                name: admin.name,
                email: admin.email,
                token: generateToken(admin._id),
            });
        } else {
            res.status(401).json({ message: 'Invalid credentials' });
        }
    } catch (error) {
        console.error('Login Error:', error);
        res.status(500).json({ message: 'Server error during login.' });
    }
};

export { loginAdmin };
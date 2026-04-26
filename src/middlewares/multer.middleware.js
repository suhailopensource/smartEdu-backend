import multer from 'multer';

// Use memoryStorage to hold the file as a buffer in RAM
const storage = multer.memoryStorage();

// Initialize Multer with memory storage
const upload = multer({ storage: storage });

export default upload;
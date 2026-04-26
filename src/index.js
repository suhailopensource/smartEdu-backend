import 'dotenv/config';
import app from "./app.js";
import connectDB from "./config/database.js";
import { adminAuthRoutes, adminCourseRoutes, adminPaymentRoutes, adminRoutes, adminEventRoutes, adminAssignmentRoutes, adminAnalyticsRoutes, adminMlRoutes, collegeRoutes, semesterRoutes, yearOfStudyRoutes, branchRoutes, domainRoutes } from "./api/routes/v1/index.js"
import { userAuthRoutes, userCourseRoutes, userEventRoutes, userRoutes, userPaymentRoutes, userAssignmentRoutes, userProgressRoutes, userBrowseRoutes } from "./api/routes/v2/index.js"
import errorHandler from "./middlewares/error.middleware.js";

const port = process.env.PORT || 3000;
//set cors to *
import cors from 'cors';
app.use(cors({ origin: '*' }));

// Connect to the database
connectDB();
app.use(errorHandler)

//auth Routes
app.use('/api/v1/adminAuth', adminAuthRoutes);
app.use('/api/v2/userAuth', userAuthRoutes);

//role based routes
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v2/user', userRoutes);


// NEW ASSIGNMENT ROUTES HERE ---
app.use('/api/v1/admin', adminAssignmentRoutes);
app.use('/api/v2/user', userAssignmentRoutes);

// NEW Course routes here
app.use('/api/v1/admin', adminCourseRoutes)
app.use('/api/v2/user', userCourseRoutes)

// NEW Event routes here
app.use('/api/v1/admin', adminEventRoutes)
app.use('/api/v2/user', userEventRoutes)

// College, Semester, Year of Study, Branch, Domain routes
app.use('/api/v1/admin', collegeRoutes);
app.use('/api/v1/admin', semesterRoutes);
app.use('/api/v1/admin', yearOfStudyRoutes);
app.use('/api/v1/admin', branchRoutes);
app.use('/api/v1/admin', domainRoutes);

app.use('/api/v2/user', userProgressRoutes);

// Analytics + course request routes
app.use('/api/v1/admin', adminAnalyticsRoutes);
app.use('/api/v1/admin', adminMlRoutes);
app.use('/api/v2/user', userBrowseRoutes);
app.use('/api/v2/user', userPaymentRoutes);

//testing route
app.get('/', (req, res) => {
    res.send("smartEdu Backend Server is running...");
});

// app.listen(port, (req, res) => {
//     console.log(`Server is running on port ${port}`);
// })

app.listen(port, "0.0.0.0", () => {
    console.log(`Server is running on port ${port}`);
});

const errorHandler = (err, req, res, next) => {
    try {
        console.error(err.stack);

        // Mongoose CastError – invalid ObjectId
        if (err.name === 'CastError') 
        {
            return res.status(404).json({success: false,error: 'Resource not found'});
        }

        // Mongoose duplicate key error
        if (err.code && err.code === 11000) 
        {
            return res.status(400).json({success: false,error: 'Duplicate field value entered'});
        }

        // Mongoose validation error
        if (err.name === 'ValidationError') 
        {
            const messages = Object.values(err.errors).map(val => val.message);
            return res.status(400).json({success: false,error: messages.join(', ')});
        }

// Default to 500 Server Error
return res.status(err.statusCode || 500).json({success: false,error: err.message || 'Server Error'});

    } 
    
    catch (error) 
    {
        next(error); // Forward internal error handler failure
    }
};

export default errorHandler;



/*
Ok let me explain the code in the file `middleware/error.middleware.js`:

This code defines a custom error handling middleware for our Express.js application. The middleware function `errorHandler` takes four parameters: `err`, `req`, `res`, and `next`. Here's a breakdown of its functionality:

1. **Logging the Error**: The first line inside the try block logs the error stack trace to the console for debugging purposes.

2. **Handling Specific Errors**:

Let me explain the 3 errors as simple as possible:

    - **Mongoose CastError**: This error occurs when an invalid ObjectId is provided in a request. If the error's name is 'CastError', the middleware responds with a 404 status code and a message indicating that the resource was not found.

    - **Mongoose Duplicate Key Error**: This error occurs when there is an attempt to create a document with a duplicate value for a field that must be unique. If the error code is 11000, the middleware responds with a 400 status code and a message indicating that a duplicate field value was entered.

    - **Mongoose Validation Error**: if we try to create a json object with incorect details of the predefined schema. If the error's name is 'ValidationError', the middleware collects all validation error messages, joins them into a single string, and responds with a 400 status code along with the combined error messages.

3. **Default Error Handling**: If the error does not match any of the specific cases above, the middleware defaults to sending a 500 status code (Internal Server Error) along with the error message. If the error object has a `statusCode` property, it uses that instead.

and notice that we straight away return the response in each case, so the function exits after sending the response.

4. **Error Forwarding**: If an error occurs within the error handling logic itself, it is caught by the catch block, which then calls `next(error)` to forward the error to any subsequent error handling middleware.
*/
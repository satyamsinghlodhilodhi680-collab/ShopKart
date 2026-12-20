 const mongoose = require("mongoose");
 const Review = require("../models/Review");
 const Payment = require("../models/Payment");
 const Order = require("../models/order");

  
 async function connectDB() {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI is required.");
    }

    await mongoose.connect(process.env.MONGO_URI);
     await Promise.all([
       Review.createIndexes(),
       Payment.createIndexes(),
       Order.createIndexes(),
     ]);
 }

 module.exports = connectDB;
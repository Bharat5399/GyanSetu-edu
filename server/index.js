// Importing necessary modules and packages
require("dotenv").config();

const express = require("express");
const app = express();
const userRoutes = require("./routes/user");
const profileRoutes = require("./routes/profile");
const courseRoutes = require("./routes/Course");
const paymentRoutes = require("./routes/Payments");
const contactUsRoute = require("./routes/Contact");
const database = require("./config/database");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const { cloudinaryConnect } = require("./config/cloudinary");
const fileUpload = require("express-fileupload");

// Setting up port number
const PORT = process.env.PORT || 4000;

// Rate limits rely on Express's trusted client IP behind the hosting proxy.
const configuredProxyHops = Number(process.env.TRUST_PROXY_HOPS)
const trustProxyHops =
	Number.isInteger(configuredProxyHops) && configuredProxyHops >= 0
		? configuredProxyHops
		: 1
app.set("trust proxy", trustProxyHops)

// Connecting to database
database.connect();
 
// Middlewares
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
// app.use(
// 	cors({
// 		origin: "*",
// 		credentials: true,
// 	})
// );

app.use(
	cors({
		origin: [
			"http://localhost:3000",
			"https://gyansetu-edu.vercel.app",
		],
		credentials: true,
	})
);


app.use(
	fileUpload({
		useTempFiles: true,
		tempFileDir: "/tmp/",
		limits: { fileSize: 100 * 1024 * 1024 },
		abortOnLimit: true,
	})
);

// Connecting to cloudinary
cloudinaryConnect();

// Setting up routes
app.use("/api/v1/auth", userRoutes);
app.use("/api/v1/profile", profileRoutes);
app.use("/api/v1/course", courseRoutes);
app.use("/api/v1/payment", paymentRoutes);
app.use("/api/v1/reach", contactUsRoute);

// Testing the server
app.get("/", (req, res) => {
	return res.json({
		success: true,
		message: "Your server is up and running ...",
	});
});

// Listening to the server
app.listen(PORT, () => {
	console.log(`App is listening at ${PORT}`);
});

// End of code.

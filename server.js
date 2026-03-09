"use strict"

const express = require("express");
const session = require("express-session");
const morgan = require("morgan");
const passport = require("passport");
const indexRouter=require("./routes/index");
const authenticationRouter=require("./routes/authentication")
const adminRouter=require("./routes/admin")
const utenteRouter=require("./routes/user")


const PORT = 3000;
const app = express();

app.use(morgan("dev"));
app.use(express.static("public"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: "TRENDCHASE",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false,
        samesit: 'strict',
        maxAge: 60 * 60 * 1000
    }
}))

app.set("view engine", "ejs");
app.use(passport.initialize());
app.use(passport.session());
app.use("/",indexRouter);
app.use("/authentication",authenticationRouter);
app.use("/admin",adminRouter)
app.use("/user",utenteRouter)

app.listen(PORT, () => {
    console.log("Sever avviato correttamente");
})


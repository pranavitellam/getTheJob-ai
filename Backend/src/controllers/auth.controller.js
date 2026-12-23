const User = require("../models/user.model");
const Blacklist = require("../models/blacklist.model");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { randomUUID } = require("node:crypto");

const production = process.env.NODE_ENV === "production";
const cookie = { path: "/", httpOnly: true, secure: production, sameSite: production ? "none" : "lax" };
const view = ({_id, username, email}) => ({id:_id, username, email});
const valid = value => typeof value === "string" && !!value.trim();

function session(res, user, status, message) {
  const token = jwt.sign({id:user._id, username:user.username}, process.env.JWT_SECRET,
    {expiresIn:"1d", jwtid:randomUUID(), algorithm:"HS256"});
  res.cookie("token", token, {...cookie, maxAge:86400000});
  return res.status(status).json({message, user:view(user)});
}

exports.registerUserController = async (req,res) => {
  const {username, email, password} = req.body || {};
  if (![username,email,password].every(valid) || !/^\S+@\S+\.\S+$/.test(email.trim()) ||
      Buffer.byteLength(password) > 72)
    return res.status(400).json({message:"Enter a username, valid email and password of up to 72 bytes."});
  const data = {username:username.trim(),email:email.trim()};
  if (await User.exists({$or:[{username:data.username},{email:data.email}]}))
    return res.status(409).json({message:"Username or email already registered"});
  const user = await User.create({...data,password:await bcrypt.hash(password,10)});
  return session(res,user,201,"User registered successfully");
};

exports.loginUserController = async (req,res) => {
  const {email,password} = req.body || {};
  const user = valid(email) && valid(password) && await User.findOne({email:email.trim()});
  if (!user || !await bcrypt.compare(password,user.password))
    return res.status(401).json({message:"Invalid email or password"});
  return session(res,user,200,"User logged in successfully");
};

exports.logoutUserController = async (req,res) => {
  const token = req.cookies.token;
  res.clearCookie("token",cookie);
  if (token) await Blacklist.create({token});
  res.json({message:"User logged out successfully"});
};

exports.getMeController = async (req,res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(401).json({message:"Please sign in again"});
  res.json({user:view(user)});
};

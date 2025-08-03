const express = require("express");
const fs = require("fs");
const path = require("path");
const cors = require("cors");
const nodemailer = require("nodemailer");
const { v4: uuidv4 } = require("uuid");

const app = express();
const PORT = process.env.PORT || 3000;
const BASE_URL = "http://localhost:5500"; // For manage link

// ✅ Gmail credentials
const EMAIL = "sonusonua22409@gmail.com";
const APP_PASSWORD = "rill olsf ynri iudt";

// ✅ Email transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: EMAIL,
    pass: APP_PASSWORD,
  },
});

app.use(cors({ origin: "*" }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// ✅ Path to shared posts file
const POSTS_FILE = path.join(__dirname, "posts.json");
const CHAT_FILE = path.join(__dirname, "roommate-chats.json");

// ✅ Utilities
function loadPosts() {
  if (!fs.existsSync(POSTS_FILE)) return [];
  const data = fs.readFileSync(POSTS_FILE, "utf-8");
  return JSON.parse(data);
}
function savePosts(posts) {
  fs.writeFileSync(POSTS_FILE, JSON.stringify(posts, null, 2));
}
function loadChats() {
  if (!fs.existsSync(CHAT_FILE)) return {};
  const data = fs.readFileSync(CHAT_FILE, "utf-8");
  return JSON.parse(data);
}
function saveChats(chats) {
  fs.writeFileSync(CHAT_FILE, JSON.stringify(chats, null, 2));
}

// ====== 1. POST ROOM ======
app.post("/post-room", (req, res) => {
  const {
    name,
    phone,
    email,
    gender,
    location,
    rent,
    deposit,
    roomType,
    availability,
    facilities,
    date,
    imageLinks,
  } = req.body;

  const newRoom = {
    id: uuidv4(),
    name,
    phone,
    email,
    gender,
    location,
    rent,
    deposit,
    roomType,
    availability,
    facilities,
    date,
    imageLinks,
    type: "room",
    timestamp: new Date(),
  };

  const posts = loadPosts();
  posts.push(newRoom);
  savePosts(posts);

  const mailOptions = {
    from: EMAIL,
    to: EMAIL,
    subject: "\ud83c\udfe0 New Room Posted!",
    html: `
      <h2>New Room Details</h2>
      <p><b>Name:</b> ${name}</p>
      <p><b>Phone:</b> ${phone}</p>
      <p><b>Email:</b> ${email}</p>
      <p><b>Gender:</b> ${gender}</p>
      <p><b>Location:</b> ${location}</p>
      <p><b>Rent:</b> ₹${rent}</p>
      <p><b>Deposit:</b> ₹${deposit}</p>
      <p><b>Room Type:</b> ${roomType}</p>
      <p><b>Availability:</b> ${availability}</p>
      <p><b>Facilities:</b> ${facilities}</p>
      <p><b>Date:</b> ${date}</p>
      <p><b>Photos:</b><br>${imageLinks.map(link => `<img src="${link}" width="200"><br>`).join("")}</p>
    `,
  };

  transporter.sendMail(mailOptions, (error) => {
    if (error) {
      console.error("Email Error:", error);
      res.status(500).json({ success: false, error: "Failed to send email." });
    } else {
      res.json({ success: true, message: "Room posted and saved!" });
    }
  });
});

// ✅ GET all room posts
app.get("/room-posts", (req, res) => {
  const posts = loadPosts().filter(p => p.type === "room");
  res.json(posts);
});

// ====== 2. POST ROOMMATE ======
app.post("/roommate-post", (req, res) => {
  const { name, gender, phone, email, message } = req.body;
  const id = uuidv4();
  const newPost = {
    id,
    name,
    gender,
    phone,
    email,
    message,
    replies: [],
    type: "roommate",
    timestamp: new Date(),
  };

  const posts = loadPosts();
  posts.push(newPost);
  savePosts(posts);

  const manageLink = `${BASE_URL}/roommate-manage.html?id=${id}`;
  const mailOptions = {
    from: EMAIL,
    to: email,
    subject: "\ud83d\udcff Manage Your Roommate Post",
    html: `
      <h2>Thanks for posting!</h2>
      <p>You can manage your post using the link below:</p>
      <a href="${manageLink}">${manageLink}</a>
    `,
  };

  transporter.sendMail(mailOptions, () => {
    res.json({ success: true });
  });
});

// ====== 3. GET ALL ROOMMATE POSTS ======
app.get("/roommate-posts", (req, res) => {
  const posts = loadPosts().filter(p => p.type === "roommate");
  res.json(posts);
});

// ====== 4. ADD REPLY ======
app.post("/roommate-reply", (req, res) => {
  const { postId, senderName, senderEmail, replyMessage } = req.body;

  const posts = loadPosts();
  const post = posts.find(p => p.id === postId);
  if (!post) return res.status(404).json({ success: false, error: "Post not found." });

  post.replies.push({ senderName, senderEmail, replyMessage, timestamp: new Date() });
  savePosts(posts);
  res.json({ success: true });
});

// ====== 5. DELETE POST ======
app.delete("/roommate-delete/:id", (req, res) => {
  const { id } = req.params;
  let posts = loadPosts();
  const before = posts.length;
  posts = posts.filter(p => p.id !== id);
  savePosts(posts);
  res.json({ success: posts.length < before });
});

// ====== 6. PRIVATE REPLY SYSTEM ======
app.post("/private-reply", (req, res) => {
  const { postId, senderName, senderEmail, message } = req.body;
  const chats = loadChats();
  if (!chats[postId]) chats[postId] = [];

  chats[postId].push({
    senderName,
    senderEmail,
    message,
    timestamp: new Date(),
  });

  saveChats(chats);
  res.json({ success: true });
});

app.get("/private-reply/:postId", (req, res) => {
  const postId = req.params.postId;
  const chats = loadChats();
  res.json(chats[postId] || []);
});

// ====== 7. PATCH ROOMMATE POST (Edit Message) ======
app.patch("/roommate-post/:id", (req, res) => {
  const { id } = req.params;
  const { message } = req.body;

  const posts = loadPosts();
  const index = posts.findIndex(p => p.id === id);

  if (index === -1) return res.status(404).send("Post not found");

  posts[index].message = message;
  posts[index].updatedAt = new Date().toISOString();
  savePosts(posts);

  res.send({ success: true });
});

// ====== 8. TEST ROUTE ======
app.get("/", (req, res) => {
  res.send("✅ Find Near Room backend is live!");
});

// ====== START SERVER ======
app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);
});

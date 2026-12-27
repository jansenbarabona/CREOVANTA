require("dotenv").config();
const express = require("express");
const fs = require("fs");
const path = require("path");
const cron = require("node-cron");
const nodemailer = require("nodemailer");

const app = express();
app.use(express.json({limit:"2mb"}));
app.use(express.static(path.join(__dirname,"public")));

const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname,"data","db.json");
const defaults = {
  tasks: [], events: [], content: [], affiliates: [], automations: [],
  notes: [], agentRuns: [], settings: { timezone: process.env.APP_TIMEZONE || "Asia/Manila" }
};
function loadDB(){
  try { return {...defaults,...JSON.parse(fs.readFileSync(DB_FILE,"utf8"))}; }
  catch { return structuredClone(defaults); }
}
let db = loadDB();
function save(){ fs.mkdirSync(path.dirname(DB_FILE),{recursive:true}); fs.writeFileSync(DB_FILE,JSON.stringify(db,null,2)); }
const id = () => Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const safeEqual = (a,b) => a === b;
app.use("/api", (req,res,next)=>{
  const pass = process.env.DASHBOARD_PASSWORD;
  if(pass && req.path !== "/health" && !safeEqual(req.headers["x-dashboard-password"] || "",pass))
    return res.status(401).json({error:"Dashboard password required. Configure your session in Settings."});
  next();
});
app.get("/api/health",(req,res)=>res.json({ok:true,app:"CREOVANTA CREATOR OS",time:new Date().toISOString()}));
app.get("/api/bootstrap",(req,res)=>res.json({db, integrations:{
  ai:!!process.env.AI_API_KEY, email:!!(process.env.SMTP_HOST&&process.env.NOTIFICATION_EMAIL),
  github:true, social:"manual/API integration required"
}}));

const collections = ["tasks","events","content","affiliates","automations","notes"];
for(const name of collections){
  app.get(`/api/${name}`,(req,res)=>res.json(db[name]));
  app.post(`/api/${name}`,(req,res)=>{
    const item={id:id(),createdAt:new Date().toISOString(),...req.body};
    db[name].unshift(item); save(); res.status(201).json(item);
  });
  app.patch(`/api/${name}/:id`,(req,res)=>{
    const item=db[name].find(x=>x.id===req.params.id);
    if(!item) return res.status(404).json({error:"Not found"});
    Object.assign(item,req.body,{updatedAt:new Date().toISOString()}); save(); res.json(item);
  });
  app.delete(`/api/${name}/:id`,(req,res)=>{
    const n=db[name].length; db[name]=db[name].filter(x=>x.id!==req.params.id);
    save(); res.json({deleted:n!==db[name].length});
  });
}

app.post("/api/ai",async(req,res)=>{
  if(!process.env.AI_API_KEY) return res.status(503).json({error:"AI is not configured. Add AI_BASE_URL, AI_API_KEY and AI_MODEL to your hosting environment, then restart."});
  try{
    const base=(process.env.AI_BASE_URL||"https://api.openai.com/v1").replace(/\/$/,"");
    const r=await fetch(base+"/chat/completions",{
      method:"POST",headers:{"Authorization":`Bearer ${process.env.AI_API_KEY}`,"Content-Type":"application/json"},
      body:JSON.stringify({model:process.env.AI_MODEL||"gpt-4o-mini",messages:[
        {role:"system",content:"You are CREOVANTA Creator OS, a practical assistant for a busy independent digital creator. Give actionable, realistic plans. Do not claim to have published, sent, purchased, or executed anything unless a connected tool confirms it. Respect platform policies and copyright."},
        {role:"user",content:String(req.body.prompt||"").slice(0,12000)}
      ],temperature:0.7})
    });
    const data=await r.json(); if(!r.ok) return res.status(r.status).json({error:data.error?.message||"AI provider request failed"});
    res.json({text:data.choices?.[0]?.message?.content||"No response"});
  }catch(e){res.status(500).json({error:e.message});}
});

app.get("/api/github",async(req,res)=>{
  const q=String(req.query.q||"AI agents automation").slice(0,200);
  try{
    const headers={"Accept":"application/vnd.github+json"};
    if(process.env.GITHUB_TOKEN) headers.Authorization=`Bearer ${process.env.GITHUB_TOKEN}`;
    const r=await fetch("https://api.github.com/search/repositories?q="+encodeURIComponent(q)+"&sort=stars&per_page=12",{headers});
    const data=await r.json();
    if(!r.ok) return res.status(r.status).json({error:data.message||"GitHub search failed"});
    res.json((data.items||[]).map(x=>({name:x.full_name,description:x.description,stars:x.stargazers_count,language:x.language,url:x.html_url,updated:x.updated_at})));
  }catch(e){res.status(500).json({error:e.message});}
});

app.post("/api/email/test",async(req,res)=>{
  if(!process.env.SMTP_HOST||!process.env.SMTP_USER||!process.env.SMTP_PASS||!process.env.NOTIFICATION_EMAIL)
    return res.status(503).json({error:"Email is not configured. Add SMTP settings and NOTIFICATION_EMAIL to your hosting environment."});
  try{
    const transporter=nodemailer.createTransport({
      host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),
      secure:String(process.env.SMTP_SECURE)==="true",
      auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}
    });
    const info=await transporter.sendMail({
      from:process.env.EMAIL_FROM||process.env.SMTP_USER,
      to:process.env.NOTIFICATION_EMAIL,
      subject:"CREOVANTA CREATOR OS — test notification",
      text:"Your CREOVANTA CREATOR OS email integration is configured."
    });
    res.json({ok:true,messageId:info.messageId});
  }catch(e){res.status(500).json({error:e.message});}
});

app.post("/api/automations/:id/run",async(req,res)=>{
  const a=db.automations.find(x=>x.id===req.params.id);
  if(!a) return res.status(404).json({error:"Automation not found"});
  a.lastRunAt=new Date().toISOString(); a.lastResult="Triggered manually";
  save(); res.json({ok:true,automation:a,message:"Automation trigger recorded. Configure an action before enabling external execution."});
});

// Recurring reminders: sends a daily digest for overdue and due-today tasks when email is configured.
async function sendDailyDigest(){
  if(!process.env.SMTP_HOST||!process.env.SMTP_USER||!process.env.SMTP_PASS||!process.env.NOTIFICATION_EMAIL) return;
  const today=new Date().toISOString().slice(0,10);
  const due=db.tasks.filter(t=>t.dueDate && t.dueDate<=today && t.status!=="Done");
  if(!due.length) return;
  const transporter=nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:String(process.env.SMTP_SECURE)==="true",auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}});
  await transporter.sendMail({from:process.env.EMAIL_FROM||process.env.SMTP_USER,to:process.env.NOTIFICATION_EMAIL,subject:`CREOVANTA daily task reminder — ${due.length} task(s)`,text:due.map(t=>`• ${t.title} (${t.dueDate}) — ${t.status||"Todo"}`).join("\n")});
}
cron.schedule("0 8 * * *",()=>sendDailyDigest().catch(console.error),{timezone:process.env.APP_TIMEZONE||"Asia/Manila"});

app.get("*",(req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.listen(PORT,"0.0.0.0",()=>console.log(`CREOVANTA CREATOR OS running on ${PORT}`));


require('dotenv').config();
const express=require('express');
const cors=require('cors');
const mysql=require('mysql2');
const midtransClient=require('midtrans-client');

const app=express();
app.use(cors({origin:"*"}));
app.use(express.json());

const db=mysql.createConnection({
host:process.env.DB_HOST,
user:process.env.DB_USER,
password:process.env.DB_PASS,
database:process.env.DB_NAME
});

db.connect(err=>{
if(err) console.log(err);
else console.log("MYSQL CONNECTED");
});

let snap=new midtransClient.Snap({
isProduction:false,
serverKey:process.env.MIDTRANS_SERVER_KEY,
clientKey:process.env.MIDTRANS_CLIENT_KEY
});

app.get("/",(req,res)=>{
res.send("ZSTORE PRO BACKEND RUNNING");
});

app.post("/create-order",async(req,res)=>{

const {userId,zoneId,product,price,whatsapp}=req.body;
const orderId="ZSTORE-"+Date.now();

const parameter={
transaction_details:{
order_id:orderId,
gross_amount:price
},
item_details:[{
id:orderId,
price:price,
quantity:1,
name:product
}]
};

try{

const trx=await snap.createTransaction(parameter);

db.query(
"INSERT INTO orders(order_id,user_game_id,zone_id,product_name,amount,whatsapp,status) VALUES (?,?,?,?,?,?,?)",
[orderId,userId,zoneId,product,price,whatsapp,"pending"]
);

res.json({token:trx.token});

}catch(e){
console.log(e);
res.status(500).json({error:"midtrans error"});
}

});

app.post("/midtrans-callback",express.json(),(req,res)=>{

const orderId=req.body.order_id;
const status=req.body.transaction_status;

let orderStatus="pending";

if(status==="settlement"||status==="capture"){
orderStatus="paid";
}

if(status==="expire"||status==="cancel"){
orderStatus="failed";
}

db.query(
"UPDATE orders SET status=? WHERE order_id=?",
[orderStatus,orderId]
);

res.send("ok");
});

app.get("/admin/orders",(req,res)=>{

db.query("SELECT * FROM orders ORDER BY id DESC",(err,data)=>{
if(err) return res.json(err);
res.json(data);
});

});

app.listen(process.env.PORT||3000,()=>{
console.log("SERVER RUNNING");
});

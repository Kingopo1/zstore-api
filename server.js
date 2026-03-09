require("dotenv").config()

const express = require("express")
const cors = require("cors")
const midtransClient = require("midtrans-client")

const app = express()

app.use(cors())
app.use(express.json())

let snap = new midtransClient.Snap({
isProduction:false,
serverKey:process.env.MIDTRANS_SERVER_KEY,
clientKey:process.env.MIDTRANS_CLIENT_KEY
})

app.post("/midtrans-checkout", async(req,res)=>{

try{

const {order_id,price,item_name,customer_name,customer_email}=req.body

let parameter={

transaction_details:{
order_id:order_id,
gross_amount:price
},

item_details:[
{
id:order_id,
price:price,
quantity:1,
name:item_name
}
],

customer_details:{
first_name:customer_name,
email:customer_email
}

}

const transaction=await snap.createTransaction(parameter)

res.json({
token:transaction.token
})

}catch(err){

console.log(err)

res.status(500).json({
message:"error membuat transaksi"
})

}

})

const PORT=process.env.PORT || 3000

app.listen(PORT,()=>{
console.log("server jalan "+PORT)
})

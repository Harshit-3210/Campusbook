import dotenv from 'dotenv';
import {fileURLToPath} from 'node:url';import mongoose from 'mongoose';
dotenv.config({path:fileURLToPath(new URL('../.env',import.meta.url))});
export const demo=process.env.DEMO_MODE==='true';
export async function connect()
{if(!process.env.MONGODB_URI||process.env.MONGODB_URI.includes('USERNAME:PASSWORD'))
    throw Error('Set MONGODB_URI in backend/.env first.');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB connected:',mongoose.connection.name)}

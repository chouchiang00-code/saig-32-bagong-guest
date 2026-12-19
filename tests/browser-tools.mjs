import {createRequire} from 'node:module';
import path from 'node:path';
import {existsSync} from 'node:fs';
import {createGuide} from '../server.mjs';
const require=createRequire(import.meta.url);
export async function withSite(run){
 const {chromium}=require('playwright');
 const executablePath=[process.env.CHROME_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',chromium.executablePath()].find(p=>p&&existsSync(p));
 const {server,pin}=createGuide();
 const port=Number(process.env.TEST_PORT||8132);
 await new Promise((resolve,reject)=>{server.on('error',reject);server.listen(port,'127.0.0.1',resolve)});
 let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath});
  await run({browser,port,pin,url:'http://127.0.0.1:'+port});
 }finally{
  await browser?.close();server.closeAllConnections();await new Promise(r=>server.close(r));
 }
}
export async function navigate(browser,url,size={width:1440,height:900}){
 const context=await browser.newContext({viewport:size,locale:'zh-CN',timezoneId:'Asia/Shanghai'});
 const page=await context.newPage();page.setDefaultTimeout(6000);
 page.on('pageerror',e=>console.log('Browser error:',e.message,e.stack));
 await page.goto(url,{waitUntil:'networkidle'});await page.evaluate(()=>document.fonts.ready);
 return page;
}
export async function ask(page,q){
 const count=await page.locator('.turn').count();
 await page.locator('#ask').fill(q);await page.locator('#send').click();
 await page.waitForFunction(n=>document.querySelectorAll('.turn').length>n,count);
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 return page.locator('.answer').last().innerText();
}
export async function login(page,pin){
 await page.locator('#pin').fill(pin);await page.locator('#enterDesk').click();await page.locator('#workspace').waitFor({state:'visible'});
}
export async function shot(page,target){
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 await page.screenshot({path:target,animations:'disabled'});
}


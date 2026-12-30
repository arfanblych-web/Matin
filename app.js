const $=id=>document.getElementById(id),cfg=window.MATIN_CONFIG||{},online=!!(window.supabase&&cfg.SUPABASE_URL?.startsWith("https://")&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_ANON_KEY.startsWith("YOUR_")),sb=online?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null,key="matin_demo_v1",s={mode:"demo",user:null,chats:[],active:null,reply:null,channel:null,typingTimer:null,auth:"login"};const id=()=>crypto.randomUUID(),time=()=>new Date().toISOString(),fmt=t=>new Intl.DateTimeFormat("fa-IR",{hour:"2-digit",minute:"2-digit"}).format(new Date(t));function say(t){$("toast").textContent=t;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2400)}function save(){if(s.mode==="demo")localStorage.setItem(key,JSON.stringify({user:s.user,chats:s.chats}))}function demo(){let d;try{d=JSON.parse(localStorage.getItem(key))}catch{}if(d){s.user=d.user;s.chats=d.chats;return}s.user={id:"demo",display_name:"متین",username:"matin",bio:"سلام، به متین خوش آمدی"};s.chats=[{id:"welcome",title:"گفتگوی خوش‌آمدگویی",messages:[{id:id(),sender_id:"system",text:"سلام متین! 👋 این محیط نمایشی پیام‌رسان متین است.",created_at:time()}]}];save()}function show(){ $("auth").classList.add("hide");$("messenger").classList.remove("hide");$("myName").textContent=s.user.display_name;$("myUser").textContent="@"+s.user.username;$("avatar").textContent=s.user.display_name[0];$("modeLabel").textContent=s.mode==="demo"?"حالت نمایشی محلی":"اتصال آنلاین Supabase";renderChats()}function current(){return s.chats.find(c=>c.id===s.active)}function renderChats(){const box=$("chats");box.replaceChildren();let q=$("search").value.toLowerCase();s.chats.filter(c=>c.title.toLowerCase().includes(q)).forEach(c=>{let row=document.createElement("div");row.className="chat-row"+(c.id===s.active?" active":"");let av=document.createElement("span");av.className="avatar";av.textContent=c.title[0];let copy=document.createElement("div"),title=document.createElement("strong"),last=document.createElement("small");title.textContent=c.title;last.textContent=c.messages.at(-1)?.text||"هنوز پیامی نیست";copy.append(title,last);row.append(av,copy);row.onclick=()=>open(c.id);box.append(row)})}function open(cid){s.active=cid;markRead(cid);$("messenger").classList.add("open");$("welcome").classList.add("hide");$("chat").classList.remove("hide");$("chatTitle").textContent=current().title;$("chatAvatar").textContent=current().title[0];renderMessages();renderChats();subscribe()}function renderMessages(){let box=$("messages");box.replaceChildren();(current()?.messages||[]).forEach(m=>{let wrap=document.createElement("article");wrap.className="msg"+(m.sender_id===s.user.id?" mine":"");let b=document.createElement("div");b.className="bubble";b.textContent=m.deleted?"این پیام حذف شده است":m.text;wrap.append(b);let meta=document.createElement("div");meta.className="meta";meta.textContent=fmt(m.created_at);if(m.sender_id===s.user.id){let read=(current().members||[]).some(x=>x.user_id!==s.user.id&&x.last_read_at&&new Date(x.last_read_at)>=new Date(m.created_at));meta.textContent+=" · "+(read?"خوانده شد":"ارسال شد")}wrap.append(meta);if(m.file_url){if(/^image\//i.test(m.file_type||"")||/\.(png|jpe?g|gif|webp)$/i.test(m.file_name||"")){let preview=document.createElement("img");preview.className="message-image";preview.alt=m.file_name||"تصویر پیوست";if(m.file_url.startsWith("http"))preview.src=m.file_url;else if(s.mode==="online")sb.storage.from("chat-files").createSignedUrl(m.file_url,3600).then(({data,error})=>{if(!error&&data?.signedUrl)preview.src=data.signedUrl});else preview.src=m.file_url;wrap.append(preview)}if((m.file_type||"").startsWith("audio/")){let player=document.createElement("audio");player.controls=true;player.preload="metadata";player.className="voice-player";if(m.file_url.startsWith("http"))player.src=m.file_url;else if(s.mode==="online")sb.storage.from("chat-files").createSignedUrl(m.file_url,3600).then(({data,error})=>{if(!error&&data?.signedUrl)player.src=data.signedUrl});else player.src=m.file_url;wrap.append(player)}let link=document.createElement("a");link.className="file-link";link.target="_blank";link.rel="noopener noreferrer";link.textContent=m.file_name||"مشاهده پیوست";if(m.file_url.startsWith("http"))link.href=m.file_url;else if(s.mode==="online")sb.storage.from("chat-files").createSignedUrl(m.file_url,3600).then(({data,error})=>{if(!error&&data?.signedUrl)link.href=data.signedUrl});else link.href=m.file_url;wrap.append(link)}if(m.sender_id===s.user.id&&!m.deleted){let acts=document.createElement("div");acts.className="actions";for(let [label,fn] of [["پاسخ",()=>{s.reply=m;$("reply").textContent="پاسخ به: "+m.text+" ×";$("reply").classList.remove("hide")}],["ویرایش",()=>edit(m)],["حذف",()=>del(m)]]){let a=document.createElement("button");a.textContent=label;a.onclick=fn;acts.append(a)}wrap.append(acts)}box.append(wrap)});box.scrollTop=box.scrollHeight}async function edit(m){let v=prompt("متن جدید",m.text);if(v===null||!v.trim())return;if(s.mode==="demo"){m.text=v.trim();save()}else{let {error}=await sb.from("messages").update({content:v.trim(),edited_at:time()}).eq("id",m.id);if(error)return say(error.message)}renderMessages()}async function del(m){if(!confirm("پیام حذف شود؟"))return;if(s.mode==="demo"){m.deleted=true;save()}else{let {error}=await sb.from("messages").update({content:"",deleted_at:time()}).eq("id",m.id);if(error)return say(error.message)}renderMessages()}async function send(text,file){let c=current(),url=null,name=null;if(file){if(file.size>5*1024*1024)return say("حداکثر حجم فایل ۵ مگابایت است.");if(!/^(image\/(png|jpeg|webp|gif)|application\/pdf|text\/plain|audio\/(webm|ogg|mp4|mpeg|wav|aac)(;.*)?)$/i.test(file.type))return say("نوع فایل مجاز نیست.");name=file.name;if(s.mode==="online"){let path=s.user.id+"/"+id()+"-"+file.name.replace(/[^\w.-]/g,"_"),up=await sb.storage.from("chat-files").upload(path,file);if(up.error)return say(up.error.message);url=up.data.path}else url=URL.createObjectURL(file)}if(s.mode==="demo"){c.messages.push({id:id(),sender_id:s.user.id,text,created_at:time(),file_name:name,file_url:url,file_type:file?.type||null,reply_to:s.reply?.id});save()}else{let {error}=await sb.from("messages").insert({conversation_id:c.id,sender_id:s.user.id,content:text,reply_to:s.reply?.id,file_name:name,file_url:url,file_type:file?.type||null});if(error)return say(error.message)}s.reply=null;$("reply").classList.add("hide");renderMessages();renderChats()}$("sendForm").onsubmit=e=>{e.preventDefault();let v=$("message").value.trim();if(!v)return;$("message").value="";send(v)};$("attach").onclick=()=>$("file").click();$("file").onchange=e=>{let f=e.target.files[0];if(f)send("",f);e.target.value=""};function subscribe(){if(s.mode!=="online")return;s.channel?.unsubscribe();s.channel=sb.channel("chat-"+s.active).on("postgres_changes",{event:"*",schema:"public",table:"messages",filter:"conversation_id=eq."+s.active},p=>{let c=current(),r=p.new;if(p.eventType==="INSERT"&&!c.messages.some(m=>m.id===r.id))c.messages.push({id:r.id,sender_id:r.sender_id,text:r.content,created_at:r.created_at,deleted:!!r.deleted_at,file_url:r.file_url,file_name:r.file_name,file_type:r.file_type});else if(p.eventType==="UPDATE"){let m=c.messages.find(x=>x.id===r.id);if(m){m.text=r.content;m.deleted=!!r.deleted_at}}renderMessages();renderChats()}).on("postgres_changes",{event:"*",schema:"public",table:"typing_status",filter:"conversation_id=eq."+s.active},p=>{let row=p.new;if(row.user_id!==s.user.id){$("typingIndicator").textContent=row.is_typing?"در حال نوشتن...":""}}).on("postgres_changes",{event:"UPDATE",schema:"public",table:"conversation_members",filter:"conversation_id=eq."+s.active},p=>{let member=current().members?.find(x=>x.user_id===p.new.user_id);if(member)member.last_read_at=p.new.last_read_at;renderMessages()}).subscribe()}
async function markRead(cid){if(s.mode!=="online")return;let stamp=time();let {error}=await sb.from("conversation_members").update({last_read_at:stamp}).eq("conversation_id",cid).eq("user_id",s.user.id);if(!error){let m=current()?.members?.find(x=>x.user_id===s.user.id);if(m)m.last_read_at=stamp;renderMessages()}}
async function setTyping(active){if(s.mode!=="online"||!s.active)return;await sb.from("typing_status").upsert({conversation_id:s.active,user_id:s.user.id,is_typing:active,updated_at:time()},{onConflict:"conversation_id,user_id"})}async function load(){let p=await sb.from("profiles").select("*").eq("id",s.user.id).single();if(p.error)throw p.error;s.user={...s.user,display_name:p.data.display_name,username:p.data.username,bio:p.data.bio};let ms=await sb.from("conversation_members").select("conversation_id,conversations(id,title,type)").eq("user_id",s.user.id);if(ms.error)throw ms.error;s.chats=[];for(let x of ms.data){let c=x.conversations;if(!c)continue;let r=await sb.from("messages").select("*").eq("conversation_id",c.id).order("created_at");s.chats.push({...c,members:(await sb.from("conversation_members").select("user_id,last_read_at").eq("conversation_id",c.id)).data||[],messages:(r.data||[]).map(m=>({id:m.id,sender_id:m.sender_id,text:m.content,created_at:m.created_at,deleted:!!m.deleted_at,file_url:m.file_url,file_name:m.file_name,file_type:m.file_type}))})}}$("authForm").onsubmit=async e=>{e.preventDefault();if(!online)return say("config.js را تنظیم کن یا حالت نمایشی را انتخاب کن.");let email=$("email").value.trim(),password=$("password").value,r;if(s.auth==="signup"){let username=$("username").value.trim().toLowerCase();if(!/^[a-z0-9_]{3,24}$/.test(username))return say("نام کاربری باید ۳ تا ۲۴ حرف انگلیسی، عدد یا _ باشد.");r=await sb.auth.signUp({email,password,options:{data:{username,display_name:$("displayName").value.trim()}}})}else r=await sb.auth.signInWithPassword({email,password});if(r.error)return say(r.error.message);if(s.auth==="signup")return say("ثبت‌نام شد؛ ایمیل را تأیید و سپس وارد شو.");s.mode="online";s.user=r.data.user;try{await load();show()}catch(x){say(x.message)}};document.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{s.auth=b.dataset.mode;document.querySelectorAll("[data-mode]").forEach(x=>x.classList.toggle("active",x===b));let yes=s.auth==="signup";$("nameField").classList.toggle("hide",!yes);$("userField").classList.toggle("hide",!yes);$("authForm").querySelector(".primary").textContent=yes?"ساخت حساب":"ورود به حساب"});$("demo").onclick=()=>{s.mode="demo";demo();show()};$("search").oninput=renderChats;$("settings").onclick=()=>{$("editName").value=s.user.display_name;$("editUser").value=s.user.username;$("bio").value=s.user.bio||"";$("dark").checked=document.body.classList.contains("dark");$("settingsDialog").showModal()};$("save").onclick=async()=>{let p={display_name:$("editName").value.trim(),username:$("editUser").value.trim().toLowerCase(),bio:$("bio").value.trim()};if(!p.display_name||!/^[a-z0-9_]{3,24}$/.test(p.username))return say("اطلاعات پروفایل معتبر نیست.");if(s.mode==="online"){let {error}=await sb.from("profiles").update(p).eq("id",s.user.id);if(error)return say(error.message)}Object.assign(s.user,p);$("myName").textContent=p.display_name;$("myUser").textContent="@"+p.username;document.body.classList.toggle("dark",$("dark").checked);save();$("settingsDialog").close()};$("avatarFile").onchange=async e=>{let f=e.target.files[0];if(!f)return;if(f.size>2*1024*1024||!/^image\/(png|jpeg|webp)$/.test(f.type))return say("تصویر مجاز: PNG/JPG/WebP تا ۲ مگابایت");let reader=new FileReader();reader.onload=()=>{let img=document.createElement("img");img.src=reader.result;$("avatar").replaceChildren(img)};reader.readAsDataURL(f)};$("logout").onclick=async()=>{if(s.mode==="online")await sb.auth.signOut();location.reload()};$("back").onclick=()=>$("messenger").classList.remove("open");$("message").addEventListener("input",()=>{if(s.mode!=="online")return;clearTimeout(s.typingTimer);setTyping(true);s.typingTimer=setTimeout(()=>setTyping(false),1300)});$("message").addEventListener("blur",()=>setTyping(false));
if(online)sb.auth.getSession().then(async({data})=>{if(data.session){s.mode="online";s.user=data.session.user;try{await load();show()}catch{}}});
if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));}

$("newChat").onclick=()=>{if(s.mode!=="online")return say("ساخت گفتگوی خصوصی در حالت نمایشی در دسترس نیست.");$("newChatDialog").showModal()};
$("createChat").onclick=async()=>{let username=$("targetUsername").value.trim().toLowerCase();if(!/^[a-z0-9_]{3,24}$/.test(username))return say("نام کاربری معتبر وارد کن.");let found=await sb.from("profiles").select("id").eq("username",username).single();if(found.error)return say("کاربر پیدا نشد.");let made=await sb.rpc("create_private_conversation",{other_user:found.data.id});if(made.error)return say(made.error.message);$("newChatDialog").close();await load();show();open(made.data)};

$("createGroup").onclick=async()=>{let title=$("groupTitle").value.trim(),users=$("groupUsers").value.split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);if(s.mode!=="online")return say("ساخت گروه به Supabase نیاز دارد.");if(title.length<2||!users.length)return say("نام گروه و حداقل یک عضو را وارد کن.");let made=await sb.rpc("create_group_conversation",{group_title:title,usernames:users});if(made.error)return say(made.error.message);$("newChatDialog").close();await load();show();open(made.data)};


// امکانات مرحله سوم: حضور لحظه‌ای، جست‌وجوی پیام و اعلان مرورگر
let presenceChannel=null,notificationChannel=null,messageQuery="";
const originalRenderMessages=renderMessages;
renderMessages=function(){
 originalRenderMessages();
 const q=messageQuery.trim().toLocaleLowerCase("fa");
 document.querySelectorAll("#messages .msg").forEach(el=>{
  const text=el.querySelector(".bubble")?.textContent?.toLocaleLowerCase("fa")||"";
  el.classList.toggle("search-hidden",!!q&&!text.includes(q));
 });
};
const originalSubscribe=subscribe;
subscribe=function(){
 originalSubscribe();
 if(s.mode!=="online"||!s.active)return;
 if(presenceChannel){sb.removeChannel(presenceChannel);presenceChannel=null;}if(notificationChannel){sb.removeChannel(notificationChannel);notificationChannel=null;}
 presenceChannel=sb.channel("presence-"+s.active,{config:{presence:{key:s.user.id}}})
 .on("presence",{event:"sync"},()=>{
  const state=presenceChannel.presenceState();
  const count=Object.keys(state).length;
  $("presenceLabel").textContent=count>1?"آنلاین · "+(count-1)+" عضو دیگر":"فقط شما آنلاین هستید";
 })
 .subscribe(status=>{if(status==="SUBSCRIBED")presenceChannel.track({user_id:s.user.id,online_at:time()});});
 notificationChannel=sb.channel("notice-"+s.active)
 .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages",filter:"conversation_id=eq."+s.active},payload=>{
  const m=payload.new;
  if(m.sender_id!==s.user.id&&document.hidden&&"Notification" in window&&Notification.permission==="granted"){
   new Notification("پیام جدید در "+(current()?.title||"متین"),{body:m.content||"یک فایل برای شما فرستاده شد.",icon:"./assets/icon.svg"});
  }
 }).subscribe();
}
$("messageSearch").addEventListener("input",e=>{messageQuery=e.target.value;renderMessages();});
$("notify").onclick=async()=>{
 if(!("Notification" in window))return say("این مرورگر از اعلان پشتیبانی نمی‌کند.");
 if(Notification.permission==="granted")return say("اعلان‌ها از قبل فعال هستند.");
 const permission=await Notification.requestPermission();
 say(permission==="granted"?"اعلان پیام‌های جدید فعال شد.":"اجازه اعلان داده نشد.");
};
window.addEventListener("beforeunload",()=>{if(presenceChannel)sb?.removeChannel(presenceChannel);if(notificationChannel)sb?.removeChannel(notificationChannel);});


// مرحله چهارم: مدیریت اعضا و اطلاعات گروه
function refreshGroupButton(){
 const c=current();
 $("groupManage").classList.toggle("hide",!(s.mode==="online"&&c?.type==="group"));
}
const baseOpen=open;
open=function(cid){baseOpen(cid);refreshGroupButton();};
async function groupAction(action,username=null,newTitle=null){
 const c=current();
 if(s.mode!=="online"||!c||c.type!=="group")return say("این عملیات فقط برای گروه آنلاین است.");
 const {error}=await sb.rpc("manage_group",{p_conversation_id:c.id,p_action:action,p_target_username:username,p_new_title:newTitle});
 if(error)return say(error.message);
 await load();
 const still=s.chats.some(x=>x.id===c.id);
 if(!still){$("groupDialog").close();$("messenger").classList.remove("open");$("chat").classList.add("hide");$("welcome").classList.remove("hide");renderChats();return say("از گروه خارج شدی.");}
 open(c.id);await showGroupMembers();say("تغییرات گروه ذخیره شد.");
}
async function showGroupMembers(){
 const c=current();if(!c||s.mode!=="online")return;
 $("groupRename").value=c.title;
 const {data,error}=await sb.from("conversation_members").select("user_id,role,profiles(username,display_name)").eq("conversation_id",c.id);
 if(error)return say(error.message);
 const box=$("groupMembers");box.replaceChildren();
 const me=data.find(x=>x.user_id===s.user.id);
 const admin=me?.role==="admin";
 for(const m of data){
  const row=document.createElement("div");row.className="group-member";
  const label=document.createElement("span");label.textContent=(m.profiles?.display_name||m.profiles?.username||"عضو")+" · @"+(m.profiles?.username||"")+" · "+(m.role==="admin"?"مدیر":"عضو");row.append(label);
  if(admin&&m.user_id!==s.user.id){
   const role=document.createElement("button");role.textContent=m.role==="admin"?"عزل مدیر":"ارتقای مدیر";role.onclick=()=>groupAction(m.role==="admin"?"demote":"promote",m.profiles.username);row.append(role);
   const remove=document.createElement("button");remove.textContent="حذف";remove.onclick=()=>{if(confirm("این عضو از گروه حذف شود؟"))groupAction("remove",m.profiles.username)};row.append(remove);
  }
  box.append(row);
 }
 $("renameGroup").disabled=!admin;$("addGroupUser").disabled=!admin;
}
$("groupManage").onclick=async()=>{$("groupDialog").showModal();await showGroupMembers()};
$("renameGroup").onclick=()=>groupAction("rename",null,$("groupRename").value.trim());
$("addGroupUser").onclick=()=>{const u=$("groupAddUser").value.trim().toLowerCase();if(!/^[a-z0-9_]{3,24}$/.test(u))return say("نام کاربری معتبر وارد کن.");groupAction("add",u)};
$("leaveGroup").onclick=()=>{if(confirm("از این گروه خارج می‌شوی؟"))groupAction("leave")};


// مرحله پنجم: ضبط پیام صوتی و واکنش ایموجی
let voiceRecorder=null,voiceChunks=[],voiceStream=null;
$("recordVoice").onclick=async()=>{
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return say("ضبط صدا در این مرورگر پشتیبانی نمی‌شود.");
 if(voiceRecorder?.state==="recording"){voiceRecorder.stop();return;}
 try{
  voiceStream=await navigator.mediaDevices.getUserMedia({audio:true});
  voiceChunks=[];
  voiceRecorder=new MediaRecorder(voiceStream);
  voiceRecorder.ondataavailable=e=>{if(e.data.size)voiceChunks.push(e.data)};
  voiceRecorder.onstop=()=>{$("recordVoice").textContent="🎙";$("recordState").classList.remove("active");const blob=new Blob(voiceChunks,{type:voiceRecorder.mimeType||"audio/webm"});const ext=blob.type.includes("ogg")?"ogg":blob.type.includes("mp4")?"m4a":"webm";const file=new File([blob],"voice-"+Date.now()+"."+ext,{type:blob.type.split(";")[0]});voiceStream?.getTracks().forEach(t=>t.stop());voiceStream=null;$("recordState").textContent="در حال ارسال صدا...";send("",file).finally(()=>{$("recordState").textContent=""})};
  voiceRecorder.start();$("recordVoice").textContent="■";$("recordState").textContent="در حال ضبط؛ برای پایان دوباره بزن";$("recordState").classList.add("active");
 }catch(e){say("دسترسی میکروفون داده نشد.");}
};
const priorRenderForReactions=renderMessages;
renderMessages=function(){
 priorRenderForReactions();
 const c=current();if(!c)return;
 document.querySelectorAll("#messages .msg").forEach(async(wrap)=>{
  const idx=Array.from(wrap.parentNode.children).indexOf(wrap),m=c.messages[idx];if(!m?.id||m.sender_id==="system")return;
  let row=wrap.querySelector(".reaction-row");if(!row){row=document.createElement("div");row.className="reaction-row";wrap.append(row);}
  const emojis=["👍","❤️","😂","😮","😢","🔥"];
  if(s.mode==="demo"){
   const counts=m.reactions||{};row.replaceChildren();
   emojis.forEach(emoji=>{const b=document.createElement("button");b.textContent=emoji+" "+(counts[emoji]||"");b.onclick=()=>{m.reactions=m.reactions||{};m.reactions[emoji]=(m.reactions[emoji]||0)+1;save();renderMessages()};row.append(b)});return;
  }
  const {data,error}=await sb.from("message_reactions").select("emoji,user_id").eq("message_id",m.id);
  if(error)return;
  if(!row.isConnected)return;
  row.replaceChildren();
  emojis.forEach(emoji=>{const n=data.filter(x=>x.emoji===emoji).length;if(!n)return;const b=document.createElement("button");b.textContent=emoji+" "+n;b.onclick=async()=>{const mine=data.some(x=>x.emoji===emoji&&x.user_id===s.user.id);const q=mine?sb.from("message_reactions").delete().eq("message_id",m.id).eq("user_id",s.user.id).eq("emoji",emoji):sb.from("message_reactions").insert({message_id:m.id,user_id:s.user.id,emoji});const result=await q;if(result.error)return say(result.error.message);renderMessages()};row.append(b)});
  const add=document.createElement("button");add.textContent="＋";add.title="واکنش";add.onclick=()=>{const emoji=prompt("ایموجی: 👍 ❤️ 😂 😮 😢 🔥","❤️");if(emojis.includes(emoji)){sb.from("message_reactions").insert({message_id:m.id,user_id:s.user.id,emoji}).then(({error})=>{if(error&&error.code!=="23505")say(error.message);renderMessages()})}};row.append(add);
 });
};
const previousSendForm=$("sendForm").onsubmit;

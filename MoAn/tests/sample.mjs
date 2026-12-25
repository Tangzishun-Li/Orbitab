// Public examples, unrelated to the user's library. No downloads or site requests.
export const sampleFolders = [
  ['收藏夹栏', [
    ['GitHub','github.com'],['ChatGPT','chatgpt.com'],['Gmail','mail.google.com'],
    ['Google 日历','calendar.google.com'],['Notion','notion.so'],['YouTube','youtube.com'],
    ['哔哩哔哩','www.bilibili.com'],['知乎','www.zhihu.com']
  ]],
  ['学习与研究', [
    ['谷歌学术','scholar.google.com'],['arXiv','arxiv.org'],['Overleaf','www.overleaf.com'],
    ['DeepL 翻译','www.deepl.com'],['维基百科','zh.wikipedia.org'],['Obsidian','obsidian.md'],
    ['DeepSeek','chat.deepseek.com'],['网盘','drive.google.com']
  ]],
  ['开发工具', [
    ['MDN Web 文档','developer.mozilla.org'],['Stack Overflow','stackoverflow.com'],
    ['Visual Studio Code','code.visualstudio.com'],['Docker','www.docker.com'],
    ['Vercel','vercel.com'],['Cloudflare','www.cloudflare.com'],['npm','www.npmjs.com'],
    ['掘金','juejin.cn'],['GitLab','gitlab.com'],['Python','www.python.org']
  ]],
  ['设计灵感', [
    ['Figma','www.figma.com'],['Dribbble','dribbble.com'],['Unsplash','unsplash.com'],
    ['Pinterest','www.pinterest.com'],['Excalidraw','excalidraw.com'],['Gemini','gemini.google.com']
  ]],
  ['影音与阅读', [
    ['豆瓣','www.douban.com'],['Spotify','open.spotify.com'],['Netflix','www.netflix.com'],
    ['Reddit','www.reddit.com'],['Hacker News','news.ycombinator.com']
  ]],
  ['协作空间', [
    ['Slack','slack.com'],['Discord','discord.com'],['Telegram','web.telegram.org'],
    ['OneDrive','onedrive.live.com']
  ]]
];

export function mockTree() {
  const root = { id:'0', title:'', children:[] };
  let index = 100;
  const folder = (parent, title, id) => {
    const node = { id:id || String(index++), parentId:parent.id, title, children:[] };
    parent.children.push(node);
    return node;
  };
  const bar = folder(root,'收藏夹栏','1');
  bar.folderType = 'bookmarks-bar';
  folder(root,'其他收藏夹','2');
  const work = folder(root,'工作区','486');
  for (const [i,[title,links]] of sampleFolders.entries()) {
    const parent = i === 0 ? bar : folder(i === 5 ? work : bar,title);
    for (const [name,host] of links) {
      parent.children.push({ id:String(index++), parentId:parent.id, title:name, url:'https://' + host + '/',
        dateAdded: Date.now() - index * 980000 });
    }
  }
  return [root];
}

export function sampleMeta(rows) {
  const meta = {};
  for (let i = 0; i < rows.length; i++) {
    const star = [0,1,4,10,16,26].includes(i);
    meta['b:' + rows[i].id] = {
      star, pinnedAt:star ? i + 1 : 0, later: [8,9,19].includes(i),
      tags: i < 3 ? ['日常'] : i >= 8 && i < 16 ? ['学术','论文'] : [],
      notes: i === 0 ? '查阅开源项目' : ''
    };
  }
  return { meta };
}

export function sampleVisits(rows) {
  const now = Date.now();
  const records = [];
  const byDay = [5,16,9,23,12,18,8,11,7,5,3];
  for (const [day,count] of byDay.entries()) {
    for (let n = 0; n < count; n++) {
      const i = records.length;
      const index = [0,1,3,16,22,6,2,26,8,15,4,7,1,4,0,1,2][i%17];
      const item = rows[i % 5 ? index : 0];
      const stamp = new Date(now);
      stamp.setDate(stamp.getDate()-day);
      stamp.setHours(9 + (n*11+day)%13, (i*17)%60, i%60, 0);
      const at = day ? +stamp : now - (n+1)*116000;
      records.push({id:'m:sample-' + i,url:item.url,title:item.title,at,source:'moan'});
    }
  }
  return records;
}

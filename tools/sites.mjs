/* Offline logos from Iconify SVG Logos and Simple Icons (CC0-1.0).
   Moodle uses Devicon (MIT), with the license inside its SVG. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const logos = require('@iconify-json/logos/icons.json');
const simple = require('@iconify-json/simple-icons/icons.json');
const devicon = require('@iconify-json/devicon/icons.json');
const devLicense = await readFile(new URL('./devicon-license.txt',import.meta.url),'utf8');
const lobeLicense = await readFile(new URL('./lobe-license.txt',import.meta.url),'utf8');
const data = [
  ['google.com', 'google-icon'],['mail.google.com','google-gmail-2020'],['calendar.google.com','google-calendar-2020'],
  ['drive.google.com','google-drive-2020'],['photos.google.com','google-photos-2020'],
  ['gemini.google.com','google-gemini-icon'],['scholar.google.com','googlescholar','#4285f4'],
  ['github.com','github-icon'],['gitlab.com','gitlab-icon'],['stackoverflow.com','stackoverflow-icon'],
  ['npmjs.com','npm-icon'],['developer.mozilla.org','mdnwebdocs','#1a2028'],['nodejs.org','nodejs-icon'],
  ['python.org','python'],['vercel.com','vercel-icon'],['docker.com','docker-icon'],['cloudflare.com','cloudflare-icon'],
  ['code.visualstudio.com','visual-studio-code'],['jupyter.org','jupyter'],['overleaf.com','overleaf','#48a349'],
  ['arxiv.org','arxiv','#b52935'],['figma.com','figma'],['notion.so notion.com','notion-icon'],
  ['obsidian.md','obsidian-icon'],['dribbble.com','dribbble-icon'],['unsplash.com','unsplash','#16191f'],
  ['excalidraw.com','excalidraw','#7258da'],['pinterest.com','pinterest'],
  ['chatgpt.com openai.com','openai-icon'],['deepseek.com chat.deepseek.com','deepseek-icon'],
  ['perplexity.ai','perplexity-icon'],['youtube.com','youtube-icon'],['bilibili.com','bilibili','#fa7299'],
  ['zhihu.com','zhihu','#1772f6'],['douban.com','douban','#13975c'],['juejin.cn','juejin','#1474ff'],
  ['baidu.com','baidu','#315efb'],['wikipedia.org zh.wikipedia.org en.wikipedia.org','wikipedia','#1f2533'],
  ['deepl.com','deepl','#174265'],['spotify.com open.spotify.com','spotify-icon'],['netflix.com','netflix-icon'],
  ['discord.com','discord-icon'],['reddit.com','reddit-icon'],['web.telegram.org','telegram'],
  ['microsoft.com','microsoft-icon'],['bing.com','bing'],['onedrive.live.com','microsoft-onedrive'],
  ['slack.com','slack-icon'],['news.ycombinator.com','ycombinator'],
  // Use exact service hosts. Do not assign the parent company's logo to
  // unrelated tenants, private servers or arbitrary user subdomains.
  ['cn.bing.com global.bing.com','bing'],['support.microsoft.com learn.microsoft.com account.microsoft.com login.microsoftonline.com','microsoft-icon'],
  ['outlook.live.com outlook.office.com outlook.office365.com outlook.com','microsoftoutlook','#0078d4'],
  ['onedrive.com onedrive.live.cn','microsoft-onedrive'],['teams.microsoft.com teams.live.com','microsoft-teams'],
  ['office.com office365.com microsoft365.com','microsoftoffice','#d83b01'],
  ['microsoftedge.microsoft.com','microsoftedge','#087ed8'],['apps.microsoft.com','microsoftstore','#217fd8'],
  ['azure.microsoft.com portal.azure.com','azure-icon'],['apple.com support.apple.com developer.apple.com','apple'],
  ['icloud.com','icloud','#2489f1'],['apps.apple.com','apple-app-store'],
  ['google.com.hk google.co.jp google.co.uk accounts.google.com images.google.com','google-icon'],
  ['docs.google.com','googledocs','#4184f4'],['sheets.google.com','googlesheets','#17a566'],
  ['translate.google.com translate.google.com.hk','googletranslate','#4285f4'],
  ['colab.research.google.com','googlecolab','#ed9700'],['maps.google.com','google-maps'],
  ['meet.google.com','google-meet-2020'],['fonts.google.com','google-fonts-icon'],
  ['console.cloud.google.com cloud.google.com','google-cloud'],['play.google.com','google-play-icon'],
  ['duckduckgo.com','duckduckgo','#df5327'],['youtube.com.hk m.youtube.com youtu.be','youtube-icon'],
  ['music.youtube.com','youtubemusic','#ff142b'],['studio.youtube.com','youtubestudio','#fd1021'],
  ['gist.github.com docs.github.com education.github.com desktop.github.com','github-icon'],
  ['explore.openai.com platform.openai.com developers.openai.com chat.openai.com help.openai.com','openai-icon'],
  ['claude.ai claude.com code.claude.com','claude-icon'],['anthropic.com console.anthropic.com','anthropic-icon'],
  ['huggingface.co','huggingface','#f1a112'],['openrouter.ai','openrouter-icon'],['grok.com','grok-icon'],
  ['qwen.ai chat.qwen.ai qianwen.com qianwen.aliyun.com tongyi.aliyun.com','qwen-icon'],['cursor.com cursor.sh','cursor-icon'],
  ['platform.deepseek.com api-docs.deepseek.com','deepseek-icon'],['pytorch.org docs.pytorch.org','pytorch-icon'],
  ['dash.cloudflare.com developers.cloudflare.com','cloudflare-icon'],['hub.docker.com docs.docker.com','docker-icon'],
  ['docs.gitlab.com','gitlab-icon'],['bitbucket.org','bitbucket'],['app.slack.com','slack-icon'],
  ['docs.python.org','python'],['pypi.org','pypi','#3273a3'],['jetbrains.com','jetbrains-icon'],
  ['leetcode.com leetcode.cn','leetcode','#e89a10'],['codeforces.com','codeforces','#257ac2'],
  ['stackexchange.com','stackexchange','#1566ae'],['medium.com','medium-icon'],['gitbook.com','gitbook','#3266d3'],
  ['ieeexplore.ieee.org ieee.org','ieee','#026b9d'],['dl.acm.org acm.org','acm','#0888cb'],
  ['semanticscholar.org','semanticscholar','#225fa9'],['researchgate.net','researchgate','#07a992'],
  ['pubmed.ncbi.nlm.nih.gov','pubmed','#285899'],['orcid.org','orcid','#88b536'],['zotero.org','zotero','#c5392b'],
  ['kaggle.com','kaggle','#10aee8'],['coursera.org','coursera','#0456d2'],['typst.app','typst','#159cb5'],
  ['m.bilibili.com space.bilibili.com live.bilibili.com search.bilibili.com t.bilibili.com b23.tv','bilibili','#fa7299'],
  ['zhuanlan.zhihu.com link.zhihu.com','zhihu','#1772f6'],['movie.douban.com book.douban.com music.douban.com','douban','#13975c'],
  ['pan.baidu.com tieba.baidu.com map.baidu.com baike.baidu.com wenku.baidu.com fanyi.baidu.com xueshu.baidu.com','baidu','#315efb'],
  ['weixin.qq.com mp.weixin.qq.com wx.qq.com wechat.com','wechat','#06bf5d'],
  ['qq.com mail.qq.com qzone.qq.com docs.qq.com','qq','#171d28'],['music.163.com','neteasecloudmusic','#dc1124'],
  ['weibo.com m.weibo.cn weibo.cn','sinaweibo','#e6192b'],['xiaohongshu.com xhslink.com','xiaohongshu','#ff2442'],
  ['kuaishou.com','kuaishou','#f34718'],['douyin.com v.douyin.com tiktok.com','tiktok-icon'],
  ['csdn.net blog.csdn.net download.csdn.net ask.csdn.net','csdn','#f24931'],['gitee.com','gitee','#c91a20'],
  ['v2ex.com','v2ex','#303442'],['taobao.com item.taobao.com s.taobao.com','taobao','#ff5000'],
  ['alipay.com','alipay','#1788f9'],['aliyun.com console.aliyun.com help.aliyun.com alibabacloud.com','alibabacloud','#ff6200'],
  ['xiaomi.com mi.com','xiaomi','#ff6400'],['x.com twitter.com','x'],['t.me telegram.org','telegram'],
  ['instagram.com','instagram-icon'],['linkedin.com','linkedin-icon'],['facebook.com','facebook'],
  ['web.whatsapp.com whatsapp.com','whatsapp-icon'],['quora.com','quora','#bf1a1a'],['pixiv.net','pixiv','#148bde'],
  ['canva.com','canva','#00a8c1'],['adobe.com','adobe-icon'],['blender.org docs.blender.org','blender'],
  ['store.steampowered.com steamcommunity.com help.steampowered.com','steam'],['steamdb.info','steamdb','#153d5e'],
  ['epicgames.com store.epicgames.com','epicgames','#19242e'],['minecraft.net','minecraft','#518732'],
  ['curseforge.com','curseforge','#eb602c'],['modrinth.com','modrinth','#16ae62'],
  ['twitch.tv','twitch'],['amazon.com amazon.co.jp amazon.co.uk','amazon','#1d2d3d'],
  ['speedtest.net','speedtest','#171841'],['archive.org web.archive.org','internetarchive','#303744'],
  ['moodle.org moodle.com moodle.net','moodle'],['convertio.co','convertio','#ff2d21'],
  ['kimi.com kimi.ai kimi.moonshot.cn','kimi-icon'],['moonshot.cn moonshot.ai','moonshot-ai-icon'],
  ['arduino.cc docs.arduino.cc create.arduino.cc projecthub.arduino.cc','arduino'],
  ['dev.epicgames.com','epicgames','#19242e'],['cn.overleaf.com','overleaf','#48a349'],
  ['developers.google.com developers.google.cn web.developers.google.cn web.dev','google-developers-icon'],
  ['sites.google.com ai.google.dev aistudio.google.com research.google','google-icon'],
  ['tensorflow.org tensorflow.google.cn playground.tensorflow.org','tensorflow'],
  ['intel.com intel.cn','intel','#0068b5'],
  ['nvidia.com nvidia.cn developer.nvidia.com learn.nvidia.com','nvidia','#76b900'],
  ['modelscope.cn modelscope.ai','modelscope','#624aff'],['anaconda.com anaconda.org','anaconda','#44a833'],
  ['datacamp.com app.datacamp.com','datacamp','#05192d'],['readthedocs.org','readthedocs','#242424'],
  ['hostinger.com hpanel.hostinger.com','hostinger','#673de6'],['netlify.com app.netlify.com','netlify-icon'],
  ['bailian.console.aliyun.com','alibabacloud','#ff6200'],['work.weixin.qq.com developer.work.weixin.qq.com','wechat','#07c160'],
  ['coze.cn coze.com code.coze.cn','coze','#4e40f1'],['opencode.ai','opencode-icon'],
  ['fandom.com','fandom','#fa005a'],['minecraft.fandom.com','minecraft','#518732'],
  ['openstreetmap.org','openstreetmap','#6baf53'],['gutenberg.org','gutenberg','#393c43'],
  ['scribd.com','scribd-icon'],['pixabay.com','pixabay','#08a574'],['pexels.com','pexels','#05a081'],
  ['creativecommons.org search.creativecommons.org','creativecommons','#222'],
  ['greasyfork.org','greasyfork','#713c35'],['processon.com','processon','#1474ef'],
  ['geeksforgeeks.org','geeksforgeeks','#288d46'],['clarivate.com jcr.clarivate.com','clarivate','#6026a1'],
  ['padlet.com','padlet','#f65a70'],['mail.protonmail.com protonmail.com mail.proton.me','protonmail','#6d4aff'],
  ['namemc.com','namemc','#171d28'],['tapas.io','tapas','#eea718'],['bandlab.com','bandlab','#ed2727'],
  ['dify.ai cloud.dify.ai','dify'],['grafana.com grafana.org','grafana'],
  ['latex-project.org latex.org','latex','#008080'],['wordpress.org wordpress.com','wordpress-icon'],
  ['inoreader.com','inoreader','#1566ab'],['sublimetext.com','sublimetext-icon'],
  ['classroom.google.com','googleclassroom','#0f9d58'],['keep.google.com','google-keep'],
  ['forms.google.com','googleforms','#7248b9'],['prism.openai.com','openai-icon'],
  ['weread.qq.com','weread','#1385fe'],['scikit-learn.org scikit-learn.org.cn','scikitlearn','#f89939'],
  ['pandas.pydata.org','pandas-icon'],['mongodb.com learn.mongodb.com','mongodb-icon'],
  ['w3schools.com','w3schools','#04aa6d'],['nasa.gov science.nasa.gov','nasa','#0955a7'],
  ['latexstudio.net','latex','#008080']
];
const dir = new URL('../extension/icons/sites/', import.meta.url);
await mkdir(dir, { recursive:true });
const lookup = {};
for (const [hosts, name, color] of data) {
  const set = name === 'moodle' ? devicon : color ? simple : logos;
  const source = set.icons[name === 'kimi-icon' ? 'kimi-icon-clean' : name];
  if (!source || /<script|<foreignObject|\son\w+=|(?:href|src)=["'](?!#)/i.test(source.body)) {
    throw new Error('Missing or non-local logo ' + name);
  }
  const width = source.width || set.width || 16;
  const height = source.height || set.height || 16;
  const body = source.body.replaceAll('currentColor', color || '#111923').replaceAll('xlink:href=', 'href=');
  const notice = set === devicon ? `<!-- Devicon: moodle\n${devLicense} -->` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${notice}${body}</svg>`;
  await writeFile(new URL(name+'.svg',dir),svg);
  for (const host of hosts.split(' ')) {
    if (lookup[host] && lookup[host] !== name) throw new Error('Ambiguous built-in icon for ' + host);
    lookup[host] = name;
  }
}
// The MIT notice travels with each vector, including in the offline demo.
for (const [hosts,file] of [
  ['cloud.tencent.com console.cloud.tencent.com tencentcloud.com','tencentcloud-color'],
  ['hunyuan.tencent.com','hunyuan-color'],['yuanbao.tencent.com','yuanbao-color'],
  ['minimax.io minimax.cn minimaxi.com agent.minimax.io agent.minimaxi.com chat.minimaxi.com platform.minimaxi.com','minimax-color'],
  ['mimo.xiaomi.com platform.xiaomimimo.com xiaomimimo.com','xiaomimimo'],
  ['volcengine.com console.volcengine.com promptpilot.volcengine.com','volcengine-color'],
  ['comfy.org docs.comfy.org comfyui.org','comfyui-color'],['doc2x.noedgeai.com','doc2x-color'],
  ['doubao.com','doubao-color'],['jimeng.jianying.com','jimeng-color'],
  ['siliconflow.cn cloud.siliconflow.cn siliconflow.com','siliconcloud-color'],
  ['ollama.com','ollama'],['trae.ai trae.cn','trae-color'],['qoder.com','qoder-color'],
  ['n8n.io docs.n8n.io','n8n-color'],['chatglm.cn glm.ai','chatglm-color'],
  ['bigmodel.cn open.bigmodel.cn zhipuai.cn','zhipu-color']
]) {
  const fileURL = new URL('../node_modules/@lobehub/icons-static-svg/icons/'+file+'.svg',import.meta.url);
  const source = await readFile(fileURL,'utf8');
  if (/<script|<foreignObject|<image|\son\w+=|(?:href|src)=["'](?!#)/i.test(source)) throw Error('Invalid logo '+file);
  const svg = source.replaceAll('1em"','128"').replaceAll('currentColor','#191b20')
    .replace('</svg>',()=>`<!-- LobeHub\n${lobeLicense} --></svg>`);
  const name = 'lobe-'+file;
  await writeFile(new URL(name+'.svg',dir),svg);
  for (const host of hosts.split(' ')) {
    if (lookup[host]) throw Error('Ambiguous logo for '+host);
    lookup[host]=name;
  }
}
// Hand-drawn scalable service marks live alongside the generated assets.
for (const host of ['aliyundrive.com','alipan.com','drive.aliyun.com']) lookup[host] = 'alipan';
await writeFile(new URL('../extension/js/sites.js',import.meta.url),
  '// Generated by tools/sites.mjs. See docs/美术素材.md for attribution.\nexport const SITES = ' +
  JSON.stringify(lookup,null,2) + ';\n');

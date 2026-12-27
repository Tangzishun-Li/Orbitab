import { mockTree } from '../tests/sample.mjs';

// Fictional extra rows exercise all organizer actions and time periods in the
// disposable HTML preview. They are never copied into the extension.
export function demoTree(now=new Date()) {
  const tree=mockTree();
  const [bar,other,work]=tree[0].children;
  const study=bar.children.find(b=>b.title==='学习与研究');
  const extras=[
    [bar,'一页杂记','https://scrapbook.invalid/memo'],
    [bar,'青山放映室','https://kino-lab.invalid/movies'],
    [bar,'夜航电台 · 音乐特辑','https://music.invalid/night'],
    [bar,'手绘地图','https://maple.invalid/map'],
    [bar,'印刷室','https://press.invalid/'],
    [bar,'图书馆 · 阅读清单','https://reader.invalid/list'],
    [study,'开发工具 · 示例代码','https://github.com/'],
    [study,'GitHub 文档','https://github.com/docs'],
    [study,'图标设计手册','https://design.invalid/logo'],
    [study,'春日歌单 · 音乐','https://music.invalid/day'],
    [other,'阅读笔记','https://reader.invalid/list'],
    [other,'独立课程目录','https://courses.invalid/class'],
    [other,'纸张样本','https://paper-lab.invalid/samples'],
    [other,'天文台','https://astro.invalid/'],
    [other,'Python','https://www.python.org/'],
    [work,'Python 开发手册','https://www.python.org/doc/'],
    [work,'GitHub 首页','https://github.com/']
  ];
  const duplicates={id:'901',title:'学习与研究',parentId:other.id,children:[]};
  other.children.push(duplicates);
  extras.push([duplicates,'开放课程','https://study.invalid/course'],[duplicates,'城市研究笔记','https://reader.invalid/maps']);
  extras.forEach(([f,title,url],i)=>f.children.push({id:String(i+920),parentId:f.id,title,url}));
  const flat=n=>n.url?[n]:n.children.flatMap(flat);
  const items=flat(tree[0]), year=now.getFullYear();
  const dates=[0,1,2,3,3,4,4,4,5,6,6,6,6,7,8,8,9,9,9,9,9,10,11,11];
  items.forEach((b,i)=>{
    const past=i%6===0?2:i%4===0||i%7===0?1:0;
    const month=dates[(i*7+4)%dates.length];
    const at=new Date(year-past,month,1+(i*13)%27,14,20);
    if(at>now)at.setFullYear(year-1);
    b.dateAdded=+at;
  });
  items[1].dateAdded=+new Date(year-3,5,23);
  items[items.length-2].dateAdded=0;
  return tree;
}

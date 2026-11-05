export const RESOURCES = ['coal','oil','garbage','uranium'];
export const RESOURCE_LABEL = {coal:'Coal',oil:'Oil',garbage:'Garbage',uranium:'Uranium',hybrid:'Coal / oil',green:'Clean energy'};
export const RESOURCE_COLOR = {coal:'#b68a60',oil:'#7d91a8',garbage:'#e6c74e',uranium:'#e47a69',hybrid:'#bd9b77',green:'#8fc49c'};
const rows = [[3,'oil',2,1],[4,'coal',2,1],[5,'hybrid',2,1],[6,'garbage',1,1],[7,'oil',3,2],[8,'coal',3,2],[9,'oil',1,1],[10,'coal',2,2],[11,'uranium',1,2],[12,'hybrid',2,2],[13,'green',0,1],[14,'garbage',2,2],[15,'coal',2,3],[16,'oil',2,3],[17,'uranium',1,2],[18,'green',0,2],[19,'garbage',2,3],[20,'coal',3,5],[21,'hybrid',2,4],[22,'green',0,2],[23,'uranium',1,3],[24,'garbage',2,4],[25,'coal',2,5],[26,'oil',2,5],[27,'green',0,3],[28,'uranium',1,4],[29,'hybrid',1,4],[30,'garbage',3,6],[31,'coal',3,6],[32,'oil',3,6],[33,'green',0,4],[34,'uranium',1,5],[35,'oil',1,5],[36,'coal',3,7],[37,'green',0,4],[38,'garbage',3,7],[39,'uranium',1,6],[40,'oil',2,6],[42,'coal',2,6],[44,'green',0,5],[46,'hybrid',3,7],[50,'green',0,6]];
export const PLANTS = Object.fromEntries(rows.map(([id,type,fuel,power])=>[id,{id,type,fuel,power}]));
export const PAY = [10,22,33,44,54,64,73,82,90,98,105,112,118,124,129,134,138,142,145,148,150];
export const income = n => PAY[Math.min(20,Math.max(0,n))];
export const CONFIG = {2:{regions:3,remove:8,limit:4,step2:10,end:21},3:{regions:3,remove:8,limit:3,step2:7,end:17},4:{regions:4,remove:4,limit:3,step2:7,end:17},5:{regions:5,remove:0,limit:3,step2:7,end:15},6:{regions:5,remove:0,limit:3,step2:6,end:14}};
// Columns: coal, oil, garbage, uranium. Rows: steps 1, 2, 3.
export const REFILL = {2:[[3,2,1,1],[4,2,2,1],[3,4,3,1]],3:[[4,2,1,1],[5,3,2,1],[3,4,3,1]],4:[[5,3,2,1],[6,4,3,2],[4,5,4,2]],5:[[5,4,3,2],[7,5,3,3],[5,6,5,2]],6:[[7,5,3,2],[9,6,5,3],[6,7,6,3]]};
export const TOTAL = {coal:24,oil:24,garbage:24,uranium:12};
export const emptyFuel = () => ({coal:0,oil:0,garbage:0,uranium:0});
export const price = (r, stock) => stock < 1 ? null : r === 'uranium' ? [16,14,12,10,8,7,6,5,4,3,2,1][stock-1] : 9-Math.ceil(stock/3);

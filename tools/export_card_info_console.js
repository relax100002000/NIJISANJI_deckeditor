/*
	更新卡片資料用：在官方カード検索頁 (https://www.takaratomy.co.jp/products/nijisanji-7colors/card-search/)
	確認年齡後、清空條件按「検索」讓全部卡片列出，再把本檔內容貼到 DevTools Console 執行。
	會下載 card_info.js，覆蓋 js/card_info.js 即可。
*/
(function(){
	var cards = document.getElementById('app')._vnode.component.proxy.cards;
	var t = function(s) { return (s || "").replace(/\r\n?/g, "\n").trim(); };
	var PDATE = {"SD01":"2026-12-26","SD02":"2026-12-26","SD03":"2026-12-26","SD04":"2026-12-26","BP01":"2026-12-26","SD":"2026-12-26"};	// 発売日 (新商品はここに追加)
	var PNAME = {"SD01":"スターターデッキ 月ノ美兎","SD02":"スターターデッキ 葛葉","SD03":"スターターデッキ 笹木咲","SD04":"スターターデッキ 加賀美ハヤト","BP01":"ブースターパック COLORS IGNITION 虹の幕開け"};
	var CN = {"C01":"赤","C02":"橙","C03":"黄","C04":"緑","C05":"青","C06":"藍","C07":"紫"};
	var seen = {}, rows = [], prods = [];
	cards.forEach(function(o) {
		if(seen[o.managementNo]) return;
		seen[o.managementNo] = 1;
		var prod = o.product.slice(0, 4), name = o.name, colors = o.colors.join(""), no = o.cardNo;
		// カラーカード: NJ-SD-Cxx が本体。NJ-BP01-Cxx (C★) などは同色 NJ-SD-Cxx のパラレル扱い
		if(o.cardType == "カラー") { var k = o.cardNo.slice(-3); no = "NJ-SD-" + k; prod = o.cardNo == no ? "SD" : prod; name = "カラーカード（" + (CN[k] || "") + "）"; colors = "ROYGBIV"[parseInt(k.slice(1), 10) - 1]; }
		else if(prods.indexOf(prod) == -1) { prods.push(prod); if(!PNAME[prod]) PNAME[prod] = o.product.slice(5).replace(/　/g, " "); }
		rows.push([o.managementNo, no, name, o.cardType, t(o.class), colors, t(o.level), t(o.power), t(o.text), t(o.limited), t(o.tags), t(o.illustrator), o.rarity, prod, t(o.flavorText), t(o.irisOne) ? "1" : "", t(o.deckLimit) ? "1" : "", t(o.horizontal) ? "1" : ""]);
	});
	prods.sort(function(a, b) { return (a.indexOf("BP") == 0 ? "0" : "1") + a < (b.indexOf("BP") == 0 ? "0" : "1") + b ? -1 : 1; });
	var consts = ["ID","CARDNO","NAME","TYPE","CLASS","COLORS","LEVEL","POWER","TEXT","LIMITED","TAGS","ILLUST","RARITY","PRODUCT","FLAVOR","IRIS","DECKLIMIT","HORIZ"];
	var s = "/*\n\tNIJISANJI 7 Colors Card Game カードデータ\n\t資料來源: 公式カード検索 https://www.takaratomy.co.jp/products/nijisanji-7colors/card-search/\n\t取得日: " + new Date().toISOString().slice(0, 10) + "（" + rows.length + " 張，含パラレル）\n\t產生方式: tools/export_card_info_console.js\n*/\n";
	s += consts.map(function(c, i) { return "const " + c + " = " + i + ";"; }).join("\n") + "\n\n";
	s += 'const IMG_BASE = "https://www.takaratomy.co.jp/products/nijisanji-7colors/card-search/images/card/";\n\n';
	s += "const PRODUCT_LIST = [\n\t// [code, 商品名, 発売日]\n" + prods.map(function(p) { return '\t["' + p + '", "' + PNAME[p] + '", "' + (PDATE[p] || "") + '"],\n'; }).join("") + '\t["SD", "カラーカード (スターターデッキ共通)", "' + PDATE.SD + '"]\n];\n\n';
	s += "var cardData = [\n" + rows.map(function(r) { return "\t" + JSON.stringify(r); }).join(",\n") + "\n];\n";
	var a = document.createElement("a");
	a.href = URL.createObjectURL(new Blob([s], { type: "text/javascript;charset=utf-8" }));
	a.download = "card_info.js";
	a.click();
	console.log("exported " + rows.length + " cards");
})();

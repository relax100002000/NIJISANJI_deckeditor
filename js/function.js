/*
	NIJISANJI 7 Colors Card Game Deck Builder
	based on WIXOSS_deckeditor (ANGE_UNITE_deckeditor 版を改寫)

	デッキ構築 (公式スターターデッキ商品仕様より)
	- チャンネルカード 1枚
	- デッキ 50枚 (ライバー / イベント / ステージ)
	- カラーカード 7枚 (7色1枚ずつ)
	- 同じカード (同じカード番号、パラレル含む) は SAME_CARD_MAX 枚まで ※公式ルール未公開のため暫定 4 枚
	- 「デッキに1枚」指定のカード (DECKLIMIT) は 1枚まで
*/

const CHANNEL_MAX = 1;
const MAIN_MAX = 50;
const COLOR_MAX = 7;
const SAME_CARD_MAX = 4;
const PAGE_SIZE = 10;

const DECK_LIST_KEY = "NJDeckNameList";
const DECK_KEY_PREFIX = "NJ_deck_";
const COMMENT_SUFFIX = "_NJcomment";

const COLOR_ORDER = ["R", "O", "Y", "G", "B", "I", "V"];
const COLOR_NAME = { "R": "赤", "O": "橙", "Y": "黄", "G": "緑", "B": "青", "I": "藍", "V": "紫" };
const COLOR_HEX = { "R": "#e53935", "O": "#fb8c00", "Y": "#fdd835", "G": "#43a047", "B": "#1e88e5", "I": "#3949ab", "V": "#8e24aa" };
const CLASS_ORDER = ["太陽", "月", "彗星", "星"];
const CLASS_RUBY = { "太陽": "ソル", "月": "ルナ", "彗星": "コメット", "星": "ステラ" };
const CLASS_CHECK = { "太陽": "k_sol", "月": "k_luna", "彗星": "k_comet", "星": "k_stella" };
const TYPE_ORDER = ["チャンネル", "ライバー", "イベント", "ステージ", "カラー"];
const TYPE_CHECK = { "チャンネル": "t_channel", "ライバー": "t_liver", "イベント": "t_event", "ステージ": "t_stage", "カラー": "t_color" };
const LEVEL_OPTIONS = ["0", "1", "2", "3", "4", "5", "6", "7"];

var cardById = {};
var artsByNo = {};
var rdeckArr = [];
var page = 0;

var channelArr = [];
var mainArr = [];
var colorArr = [];

var deckNamelist = [];

var levelobj = null, colorobj = null, typeobj = null, classobj = null;

/* ========================================================= */
/*  Init                                                      */
/* ========================================================= */

window.addEventListener('DOMContentLoaded', function() {
	var i;
	for(i = 0; i < cardData.length; i++)
	{
		var c = cardData[i];
		cardById[c[ID]] = c;
		(artsByNo[c[CARDNO]] = artsByNo[c[CARDNO]] || []).push(c);
	}

	buildFilterControls();
	buildDeckSlots();
	buildResultSlots();
	buildCharts();
	showInfotable(null);

	document.getElementById('fileinput').addEventListener('change', readSingleFile, false);
	document.getElementById('commentFileinput').addEventListener('change', readSingleCommentFile, false);

	$("#textsearch").keydown(function(event) {
		if(event.keyCode == 13) search();
	});

	onloaddeck();
	search();
	showAlldeck();
	updateDarkModeButton();
	applyDarkModeImages();
});

function hideInfo()
{
	$('#cardinformation').css('visibility', 'hidden');
}

function escapeHtml(s)
{
	return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function isParallel(c) { return c[ID] != c[CARDNO]; }
// クラスは「太陽|星」のように複数持つチャンネルがある
function classList(c) { return c[CLASS] ? c[CLASS].split("|") : []; }
function splitTags(c) { return c[TAGS] ? c[TAGS].split("|") : []; }
function colorList(c) { return c[COLORS] ? c[COLORS].split("") : []; }

function buildFilterControls()
{
	var i, str = "";

	for(i = 0; i < LEVEL_OPTIONS.length; i++)
	{
		str += "<input type=\"checkbox\" id=\"lv_" + i + "\" checked><span onclick=\"clickSpan(this)\">Lv" + LEVEL_OPTIONS[i] + " </span>&ensp;";
	}
	$("#levelChecks").html(str);

	str = "";
	for(i = 0; i < COLOR_ORDER.length; i++)
	{
		var k = COLOR_ORDER[i];
		str += "<input type=\"checkbox\" id=\"c_" + k + "\" checked><span onclick=\"clickSpan(this)\"><i class=\"color-chip\" style=\"background:" + COLOR_HEX[k] + "\"></i>" + COLOR_NAME[k] + "(" + k + ") </span>&ensp;";
	}
	str += "<input type=\"checkbox\" id=\"c_none\" checked><span onclick=\"clickSpan(this)\"><i class=\"color-chip\" style=\"background:#b0b0b0\"></i>色なし </span>";
	$("#colorChecks").html(str);

	// ライバー名 (カード名) — 出現順
	var names = [];
	for(i = 0; i < cardData.length; i++)
	{
		if(cardData[i][TYPE] != "ライバー" && cardData[i][TYPE] != "チャンネル") continue;
		if(names.indexOf(cardData[i][NAME]) == -1) names.push(cardData[i][NAME]);
	}
	str = "<option value=\"0\">--All ライバー--</option>";
	for(i = 0; i < names.length; i++) str += "<option value=\"" + escapeHtml(names[i]) + "\">" + escapeHtml(names[i]) + "</option>";
	$("#selectLiver").html(str);

	// タグ
	var tags = [];
	for(i = 0; i < cardData.length; i++)
	{
		var ts = splitTags(cardData[i]);
		for(var j = 0; j < ts.length; j++) if(tags.indexOf(ts[j]) == -1) tags.push(ts[j]);
	}
	str = "<option value=\"0\">--All タグ--</option>";
	for(i = 0; i < tags.length; i++) str += "<option value=\"" + escapeHtml(tags[i]) + "\">" + escapeHtml(tags[i]) + "</option>";
	$("#selectTag").html(str);

	str = "<option value=\"0\">--All Product--</option>";
	for(i = 0; i < PRODUCT_LIST.length; i++) str += "<option value=\"" + PRODUCT_LIST[i][0] + "\">" + escapeHtml(productLabel(PRODUCT_LIST[i][0])) + "</option>";
	$("#selectProduct").html(str);
}

function productLabel(code)
{
	for(var i = 0; i < PRODUCT_LIST.length; i++)
	{
		if(PRODUCT_LIST[i][0] == code) return "[" + code + "] " + PRODUCT_LIST[i][1];
	}
	return code;
}

/* ========================================================= */
/*  Slots                                                     */
/* ========================================================= */

function slotImg(zone, idx, w, h)
{
	return "<img id=\"" + zone + "_" + idx + "\" class=\"deck-slot\" width=\"" + w + "px\" height=\"" + h + "px\" src=\"img/empty.jpg\" alt=\"\"" +
		" onmouseover=\"onmouseShow(this, 'deck');\"" +
		" onclick=\"delDeck('" + zone + "', " + idx + ");\"" +
		" oncontextmenu=\"addDeck(this); return false;\">";
}

function buildDeckSlots()
{
	var i, str;

	$("#channelZone").html(slotImg("channel", 0, 196, 140));

	str = "";
	for(i = 0; i < COLOR_MAX; i++) str += slotImg("color", i, 72, 100);
	$("#colorZone").html(str);

	str = "";
	for(i = 0; i < MAIN_MAX; i++)
	{
		str += slotImg("main", i, 72, 100);
		if(i % 10 == 9 && i != MAIN_MAX - 1) str += "<br>";
	}
	$("#mainZone").html(str);
}

function buildResultSlots()
{
	var i, s0 = "", s1 = "";
	for(i = 0; i < PAGE_SIZE; i++)
	{
		var tag = "<img id=\"rdeck_" + i + "\" class=\"result-slot\" onmouseover=\"onmouseShow(this, 'search');\" onclick=\"addDeck(this)\" alt=\"\" height=\"172px\" width=\"124px\" src=\"img/empty.jpg\" style=\"cursor: pointer;\"> ";
		if(i < PAGE_SIZE / 2) s0 += tag; else s1 += tag;
	}
	$("#resultRow0").html(s0);
	$("#resultRow1").html(s1);
}

/* ========================================================= */
/*  Card image                                                */
/* ========================================================= */

var placeholderCache = {};

function cardImgSrc(card, big)
{
	if(!card) return "img/empty.jpg";
	return IMG_BASE + (big ? "" : "thumb/") + card[ID] + ".png";
}

// 官網圖片讀取失敗時 (離線 / 被擋) 改用文字版卡圖
document.addEventListener('error', function(e) {
	var img = e.target;
	if(!img || img.tagName !== 'IMG') return;
	var src = img.getAttribute('src') || "";
	if(src.indexOf(IMG_BASE) != 0) return;
	var c = cardById[img.getAttribute('alt') || ""];
	if(c) img.setAttribute('src', makePlaceholder(c));
}, true);

function makePlaceholder(card)
{
	if(placeholderCache[card[ID]]) return placeholderCache[card[ID]];
	var cols = colorList(card);
	var bg = cols.length ? COLOR_HEX[cols[0]] : "#888";
	var esc = function(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
	var name = card[NAME];
	var stat = card[TYPE] + (card[LEVEL] !== "" ? "  Lv" + card[LEVEL] : "") + (card[POWER] !== "" ? "  " + card[POWER] : "");
	var svg = "<svg xmlns='http://www.w3.org/2000/svg' width='573' height='800' viewBox='0 0 573 800'>" +
		"<rect width='573' height='800' rx='30' fill='#1e1e28'/>" +
		"<rect x='18' y='18' width='537' height='764' rx='22' fill='" + bg + "' opacity='0.85'/>" +
		"<rect x='40' y='150' width='493' height='420' rx='14' fill='#ffffff' opacity='0.85'/>" +
		"<text x='286' y='80' font-size='40' font-family='sans-serif' font-weight='bold' text-anchor='middle' fill='#fff'>" + esc(card[ID]) + "</text>" +
		"<text x='286' y='330' font-size='" + Math.min(48, Math.floor(480 / Math.max(name.length, 1))) + "' font-family='sans-serif' font-weight='bold' text-anchor='middle' fill='#222'>" + esc(name) + "</text>" +
		"<text x='286' y='470' font-size='30' font-family='sans-serif' text-anchor='middle' fill='#444'>IMAGE NOT LOADED</text>" +
		"<text x='286' y='660' font-size='36' font-family='sans-serif' text-anchor='middle' fill='#fff'>" + esc(stat) + "</text>" +
		"</svg>";
	var uri = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
	placeholderCache[card[ID]] = uri;
	return uri;
}

/* ========================================================= */
/*  Search                                                    */
/* ========================================================= */

function search()
{
	var i;
	var keywords = $("#textsearch").val().replace(/　/g, " ").trim().toLowerCase().split(/\s+/).filter(function(s){ return s != ""; });
	var liver = $("#selectLiver").val();
	var tag = $("#selectTag").val();
	var product = $("#selectProduct").val();
	var onlyIO = $("#onlyIO").prop("checked");
	var colorAnd = $("#colorAnd").prop("checked");
	var onlyChannelClass = $("#onlyChannelClass").prop("checked");
	var chClass = channelArr.length ? classList(channelArr[0]) : [];

	var wantColors = COLOR_ORDER.filter(function(k) { return $("#c_" + k).prop("checked"); });
	var wantNone = $("#c_none").prop("checked");

	rdeckArr = [];

	for(i = 0; i < cardData.length; i++)
	{
		var c = cardData[i];

		if(isParallel(c)) continue;
		if(onlyIO && c[IRIS] != "1") continue;
		if(!$("#" + TYPE_CHECK[c[TYPE]]).prop("checked")) continue;

		if(c[TYPE] != "カラー")
		{
			var cls = classList(c);
			if(cls.length && !cls.some(function(k) { return $("#" + CLASS_CHECK[k]).prop("checked"); })) continue;
			if(onlyChannelClass && chClass.length && cls.length && !cls.some(function(k) { return chClass.indexOf(k) != -1; })) continue;

			if(c[LEVEL] !== "")
			{
				var lv = Math.min(parseInt(c[LEVEL], 10), 7);
				if(!$("#lv_" + lv).prop("checked")) continue;
			}

			var cl = colorList(c);
			if(cl.length == 0)
			{
				if(!wantNone) continue;
			}
			else if(colorAnd)
			{
				// AND: 選択した色をすべて持つ
				var okAnd = true;
				for(var a = 0; a < wantColors.length; a++) if(cl.indexOf(wantColors[a]) == -1) { okAnd = false; break; }
				if(!okAnd || wantColors.length == 0) continue;
			}
			else
			{
				var okOr = false;
				for(var o = 0; o < cl.length; o++) if(wantColors.indexOf(cl[o]) != -1) { okOr = true; break; }
				if(!okOr) continue;
			}
		}

		if(liver != "0" && c[NAME] != liver) continue;
		if(tag != "0" && splitTags(c).indexOf(tag) == -1) continue;
		if(product != "0" && c[PRODUCT] != product) continue;

		if(keywords.length > 0)
		{
			var hay = (c[ID] + " " + c[NAME] + " " + c[TEXT] + " " + c[TAGS] + " " + c[LIMITED] + " " + c[ILLUST] + " " + c[TYPE] + " " + c[CLASS] + " " + c[FLAVOR]).toLowerCase();
			var ok = true;
			for(var k = 0; k < keywords.length; k++)
			{
				if(hay.indexOf(keywords[k]) == -1) { ok = false; break; }
			}
			if(!ok) continue;
		}

		rdeckArr.push(c);
	}

	var sortMode = $("#selectSort").val();
	if(sortMode == "1")
	{
		rdeckArr.sort(function(a, b) { return typeIdx(a) - typeIdx(b) || lvNum(a) - lvNum(b) || powNum(a) - powNum(b) || cmpId(a, b); });
	}
	else if(sortMode == "2")
	{
		rdeckArr.sort(function(a, b) { return a[NAME].localeCompare(b[NAME], "ja") || lvNum(a) - lvNum(b) || cmpId(a, b); });
	}
	else if(sortMode == "3")
	{
		rdeckArr.sort(function(a, b) { return classIdx(a) - classIdx(b) || typeIdx(a) - typeIdx(b) || lvNum(a) - lvNum(b) || cmpId(a, b); });
	}

	page = 0;
	showrdeck();
}

function checkall()
{
	$("input[type=checkbox]").prop("checked", true);
	$("#onlyIO, #colorAnd, #onlyChannelClass").prop("checked", false);
}

function uncheckall()
{
	$("input[type=checkbox]").prop("checked", false);
	$("#textsearch").val("");
	$("select[id^=select]").not("#selectDeck, #selectSort").each(function() { this.selectedIndex = 0; });
}

function clickSpan(x)
{
	var cb = $(x).prev("input[type=checkbox]");
	cb.prop("checked", !cb.prop("checked"));
}

function showrdeck()
{
	for(var i = 0; i < PAGE_SIZE; i++)
	{
		var idx = page * PAGE_SIZE + i;
		var img = $("#rdeck_" + i);
		if(idx < rdeckArr.length)
		{
			img.attr("src", cardImgSrc(rdeckArr[idx])).attr("alt", rdeckArr[idx][ID]).toggleClass("horiz", rdeckArr[idx][HORIZ] == "1");
		}
		else
		{
			img.attr("src", "img/empty.jpg").attr("alt", "").removeClass("horiz");
		}
	}
	applyDarkModeImages();

	$("#totalCard").html(rdeckArr.length);
	$("#page").html(rdeckArr.length == 0 ? "0 / 0" : (page + 1) + " / " + Math.ceil(rdeckArr.length / PAGE_SIZE));
}

function changePage(x)
{
	var maxPage = Math.max(0, Math.ceil(rdeckArr.length / PAGE_SIZE) - 1);
	if(x == "back") page = (page > 0) ? page - 1 : maxPage;
	else page = (page < maxPage) ? page + 1 : 0;
	showrdeck();
}

/* ========================================================= */
/*  Sort helpers                                              */
/* ========================================================= */

function typeIdx(c) { return TYPE_ORDER.indexOf(c[TYPE]); }
function classIdx(c) { var i = CLASS_ORDER.indexOf(classList(c)[0]); return i == -1 ? 9 : i; }
function lvNum(c) { return c[LEVEL] === "" ? 99 : parseInt(c[LEVEL], 10); }
function powNum(c) { return c[POWER] === "" ? 0 : parseInt(c[POWER], 10); }
function idKey(c)
{
	// BP → SD の順、パラレルは末尾
	var m = c[ID].match(/^NJ-([A-Z]+)(\d*)-(C?)(\d+)(S*)$/);
	if(!m) return c[ID];
	var pre = m[1] == "BP" ? "0" : (m[3] ? "2" : "1");
	return pre + m[1] + m[2] + "-" + m[4] + "-" + m[5].length;
}
function cmpId(a, b) { var x = idKey(a), y = idKey(b); return x < y ? -1 : (x > y ? 1 : 0); }

function sortMain() { mainArr.sort(function(a, b) { return typeIdx(a) - typeIdx(b) || lvNum(a) - lvNum(b) || powNum(a) - powNum(b) || cmpId(a, b); }); }
function sortColor() { colorArr.sort(function(a, b) { return COLOR_ORDER.indexOf(a[COLORS]) - COLOR_ORDER.indexOf(b[COLORS]); }); }

/* ========================================================= */
/*  Add / Delete                                              */
/* ========================================================= */

function cardLimit(c) { return c[DECKLIMIT] == "1" ? 1 : SAME_CARD_MAX; }

function countByNo(arr, no)
{
	var n = 0;
	for(var i = 0; i < arr.length; i++) if(arr[i][CARDNO] == no) n++;
	return n;
}

var toastTimer = null;
function toast(msg)
{
	var el = document.getElementById("njToast");
	if(!el)
	{
		el = document.createElement("div");
		el.id = "njToast";
		el.style.cssText = "position:fixed;left:50%;top:18px;transform:translateX(-50%);background:rgba(40,40,40,0.92);color:#fff;padding:8px 16px;border-radius:8px;z-index:3000;font-size:14px;pointer-events:none;transition:opacity .2s;";
		document.body.appendChild(el);
	}
	el.textContent = msg;
	el.style.opacity = "1";
	clearTimeout(toastTimer);
	toastTimer = setTimeout(function(){ el.style.opacity = "0"; }, 2200);
}

function addDeck(x)
{
	var id = x.alt;
	if(!id) return;
	var c = cardById[id];
	if(!c) return;

	if(c[TYPE] == "チャンネル")
	{
		if(channelArr.length >= CHANNEL_MAX)
		{
			// 1枚のみ：入れ替え
			channelArr = [c];
			toast("チャンネルカードを入れ替えました");
		}
		else channelArr.push(c);
	}
	else if(c[TYPE] == "カラー")
	{
		for(var i = 0; i < colorArr.length; i++)
		{
			if(colorArr[i][COLORS] == c[COLORS]) { toast("カラーカードは7色1枚ずつです"); return; }
		}
		colorArr.push(c);
		sortColor();
	}
	else
	{
		if(mainArr.length >= MAIN_MAX) { toast("デッキは" + MAIN_MAX + "枚です"); return; }
		var limit = cardLimit(c);
		if(countByNo(mainArr, c[CARDNO]) >= limit) { toast("同じカード (" + c[CARDNO] + ") は" + limit + "枚までです"); return; }
		mainArr.push(c);
		sortMain();
	}

	showAlldeck();
}

function delDeck(zone, idx)
{
	var arr = zone == "channel" ? channelArr : (zone == "color" ? colorArr : mainArr);
	if(idx >= arr.length) return;
	arr.splice(idx, 1);
	showAlldeck();

	var img = document.getElementById(zone + "_" + idx);
	if(img) onmouseShow(img, 'deck');
}

function addAllColors()
{
	colorArr = [];
	for(var i = 0; i < cardData.length; i++) if(cardData[i][TYPE] == "カラー" && !isParallel(cardData[i])) colorArr.push(cardData[i]);
	sortColor();
	showAlldeck();
}

function cleardeck()
{
	if(!confirm("It will clear current deck. Are you sure?")) return;
	dataInit();
}

function dataInit()
{
	channelArr = [];
	mainArr = [];
	colorArr = [];
	showAlldeck();
}

/* ========================================================= */
/*  Render deck                                               */
/* ========================================================= */

function renderZone(zone, arr, max)
{
	for(var i = 0; i < max; i++)
	{
		var img = $("#" + zone + "_" + i);
		if(i < arr.length) img.attr("src", cardImgSrc(arr[i])).attr("alt", arr[i][ID]);
		else img.attr("src", "img/empty.jpg").attr("alt", "");
	}
}

function setCount(sel, n, max)
{
	$(sel).text(n + " / " + max).removeClass("ok ng").addClass(n == max ? "ok" : (n > max ? "ng" : ""));
}

function showAlldeck()
{
	renderZone("channel", channelArr, CHANNEL_MAX);
	renderZone("color", colorArr, COLOR_MAX);
	renderZone("main", mainArr, MAIN_MAX);

	setCount("#channelCount", channelArr.length, CHANNEL_MAX);
	setCount("#colorCount", colorArr.length, COLOR_MAX);
	setCount("#mainCount", mainArr.length, MAIN_MAX);

	var n = { "ライバー": 0, "イベント": 0, "ステージ": 0 };
	for(var i = 0; i < mainArr.length; i++) n[mainArr[i][TYPE]]++;
	$("#mainDetail").text(mainArr.length ? "(ライバー " + n["ライバー"] + " / イベント " + n["イベント"] + " / ステージ " + n["ステージ"] + ")" : "");

	applyDarkModeImages();
	updatechart();

	if($("#onlyChannelClass").prop("checked")) search();
}

/* ========================================================= */
/*  Charts                                                    */
/* ========================================================= */

function getLegendColor()
{
	return document.body.classList.contains('dark-mode') ? '#e6e6e6' : 'rgb(0, 0, 0)';
}

// 在每個扇形上標出張數（0 不顯示）
var sliceCountPlugin = {
	id: 'sliceCount',
	afterDatasetsDraw: function(chart) {
		var ctx = chart.ctx;
		var ds = chart.data.datasets[0];
		var meta = chart.getDatasetMeta(0);
		ctx.save();
		ctx.font = "bold 13px sans-serif";
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		meta.data.forEach(function(arc, i) {
			var v = ds.data[i];
			if(!v || arc.hidden) return;
			var p = arc.tooltipPosition();
			ctx.lineWidth = 3;
			ctx.strokeStyle = "rgba(0,0,0,0.65)";
			ctx.strokeText(String(v), p.x, p.y);
			ctx.fillStyle = "#fff";
			ctx.fillText(String(v), p.x, p.y);
		});
		ctx.restore();
	}
};

function makeDoughnut(id, labels, colors)
{
	return new Chart(document.getElementById(id), {
		plugins: [sliceCountPlugin],
		type: 'doughnut',
		data: {
			labels: labels,
			datasets: [{ data: labels.map(function(){ return 0; }), backgroundColor: colors, hoverOffset: 4 }]
		},
		options: {
			plugins: {
				legend: { display: true, labels: { color: getLegendColor(), font: { size: 11 } } }
			}
		}
	});
}

function buildCharts()
{
	levelobj = makeDoughnut('levelChart', LEVEL_OPTIONS.map(function(x) { return "Lv" + x; }),
		['#f0f0f0', '#d8d8d8', '#c0c0c0', '#a8a8a8', '#909090', '#787878', '#606060', '#484848']);
	colorobj = makeDoughnut('colorChart', COLOR_ORDER.map(function(k) { return COLOR_NAME[k]; }),
		COLOR_ORDER.map(function(k) { return COLOR_HEX[k]; }));
	typeobj = makeDoughnut('typeChart', ['ライバー', 'イベント', 'ステージ'],
		['rgb(255, 159, 64)', 'rgb(255, 99, 132)', 'rgb(75, 192, 192)']);
	classobj = makeDoughnut('classChart', CLASS_ORDER,
		['#ff7043', '#ffd54f', '#4fc3f7', '#ba68c8']);
}

function updatechart()
{
	if(!levelobj) return;
	var lv = LEVEL_OPTIONS.map(function(){ return 0; });
	var col = COLOR_ORDER.map(function(){ return 0; });
	var type = [0, 0, 0];
	var cls = [0, 0, 0, 0];

	for(var i = 0; i < mainArr.length; i++)
	{
		var c = mainArr[i];
		type[["ライバー", "イベント", "ステージ"].indexOf(c[TYPE])]++;
		if(c[LEVEL] !== "") lv[Math.min(parseInt(c[LEVEL], 10), 7)]++;
		var cl = colorList(c);
		for(var j = 0; j < cl.length; j++) col[COLOR_ORDER.indexOf(cl[j])]++;
		classList(c).forEach(function(k) { var ci = CLASS_ORDER.indexOf(k); if(ci >= 0) cls[ci]++; });
	}

	levelobj.data.datasets[0].data = lv; levelobj.update();
	colorobj.data.datasets[0].data = col; colorobj.update();
	typeobj.data.datasets[0].data = type; typeobj.update();
	classobj.data.datasets[0].data = cls; classobj.update();
}

function updateChartsTheme()
{
	var color = getLegendColor();
	[levelobj, colorobj, typeobj, classobj].forEach(function(obj) {
		if(obj) { obj.options.plugins.legend.labels.color = color; obj.update(); }
	});
}

/* ========================================================= */
/*  Card preview                                              */
/* ========================================================= */

var bigPicLocked = false;
(function setupBigPicAltLock(){
	function setLocked(v) {
		if(v === bigPicLocked) return;
		bigPicLocked = v;
		window.bigPicLocked = v;
		document.body.classList.toggle('bigpic-locked', v);
	}
	function sync(e) { setLocked(!!e.altKey); }
	window.addEventListener('keydown', function(e) {
		if((e.key === 'Alt' || e.keyCode === 18) && !e.ctrlKey && !e.shiftKey && !e.metaKey) e.preventDefault();
		sync(e);
	}, true);
	window.addEventListener('keyup', sync, true);
	window.addEventListener('mousemove', sync, true);
	window.addEventListener('mouseover', sync, true);
	window.addEventListener('mousedown', sync, true);
	window.addEventListener('blur', function() { setLocked(false); });
})();

function onmouseShow(x, source)
{
	if(bigPicLocked) return;
	if(!x.alt) return;

	if(source == 'search') $('#cardinformation').css('margin', '150px 0px 0px 40px');
	else $('#cardinformation').css('margin', '150px 0px 0px 960px');

	var c = cardById[x.alt];
	if(!c)
	{
		$("#cardinformation").css("visibility", "hidden");
		return;
	}

	$("#cardinformation").css("visibility", "visible");
	var big = $("#big_pic");
	if(c[HORIZ] == "1") big.attr({ width: "500px", height: "358px" });
	else big.attr({ width: "358px", height: "500px" });
	big.attr("src", cardImgSrc(c, true)).attr("alt", c[ID]);
	bigPicSource = source;
	bigPicTile = (source == 'deck' && x.id) ? x.id : "";
	showInfotable(c);
	updateArtCount(c);
}

// 預覽大圖下方：異圖（パラレル）總數；只有 1 張時隱藏
function updateArtCount(c)
{
	var el = document.getElementById("artCount");
	if(!el) return;
	var arts = c ? (artsByNo[c[CARDNO]] || []) : [];
	if(arts.length > 1)
	{
		el.textContent = "異圖共 " + arts.length + " 張（點大圖選擇）";
		el.style.display = "";
	}
	else
	{
		el.textContent = "";
		el.style.display = "none";
	}
}

/* ========================================================= */
/*  異圖選擇（點大圖）                                        */
/*  - 預覽來自搜尋結果：選一張加入牌組；牌組已有同卡時可切換成「替換」 */
/*  - 預覽來自牌組：選一張替換該卡                             */
/* ========================================================= */

var bigPicSource = "search";
var bigPicTile = "";
var artPickerMode = "add";
var artPickerCard = null;
var artPickerTilePending = false;   // 從牌組點開：第一次替換優先換滑鼠所在的那張

// 點預覽大圖開啟異圖視窗。視窗不會自動關閉：
// - 加入：每點一次加入 1 張
// - 替換：每點一次把牌組中 1 張其他卡圖換成所點的卡圖
function onBigPicClick()
{
	var c = cardById[$("#big_pic").attr("alt") || ""];
	if(!c) return;
	var arts = artsByNo[c[CARDNO]] || [c];
	if(arts.length <= 1)
	{
		addDeck({ alt: c[ID] });
		return;
	}
	artPickerCard = c;
	artPickerTilePending = (bigPicSource == 'deck' && !!bigPicTile);
	artPickerMode = artPickerTilePending ? "replace" : "add";
	renderArtPicker();
	showPopup("window-container-art");
}

function tileTarget()
{
	var m = bigPicTile.match(/^(channel|main|color)_(\d+)$/);
	if(!m) return null;
	var arr = m[1] == "channel" ? channelArr : (m[1] == "color" ? colorArr : mainArr);
	var idx = parseInt(m[2], 10);
	return idx < arr.length ? { arr: arr, idx: idx } : null;
}

function renderArtPicker()
{
	var c = artPickerCard;
	var arts = artsByNo[c[CARDNO]] || [c];
	var hz = c[HORIZ] == "1";
	var inDeck = countByNo(channelArr.concat(mainArr, colorArr), c[CARDNO]);
	var s = "<div style='font-size:18px;font-weight:bold;margin-bottom:6px;'>" + escapeHtml(c[CARDNO] + " " + c[NAME]) + "　異圖 " + arts.length + " 張</div>";

	var radio = function(mode, label) {
		return "<label style='cursor:pointer;margin:0 8px;'><input type='radio' name='artMode' " + (artPickerMode == mode ? "checked" : "") + " onclick=\"artPickerMode='" + mode + "'\"> " + label + "</label>";
	};
	if(inDeck > 0)
	{
		s += "<div style='margin-bottom:10px;'>牌組中有 " + inDeck + " 張：" + radio("add", "加入") + radio("replace", "替換") + "</div>";
	}
	else
	{
		s += "<div style='margin-bottom:10px;'>點選卡圖加入牌組</div>";
	}

	for(var i = 0; i < arts.length; i++)
	{
		var a = arts[i];
		var n = countById(channelArr.concat(mainArr, colorArr), a[ID]);
		s += "<span style='display:inline-block;margin:6px;text-align:center;vertical-align:top;cursor:pointer;' onclick=\"pickArt('" + a[ID] + "')\">" +
			"<img src='" + cardImgSrc(a, true) + "' alt='" + a[ID] + "' width='" + (hz ? 280 : 200) + "px' height='" + (hz ? 200 : 280) + "px' style='object-fit:contain;cursor:pointer;" + (n ? "border:3px solid #ffb300;" : "") + "'>" +
			"<br><span style='margin-top:0px;cursor:pointer;'>" + escapeHtml(a[ID]) + "（" + escapeHtml(a[RARITY]) + "）" + (n ? "　<b style='color:#e65100;'>牌組中 " + n + " 張</b>" : "") + "</span></span>";
	}
	s += "<div style='margin-top:10px;'><button class='small-btn' onclick=\"document.getElementById('window-container-art').style.display='none';\">關閉</button></div>";
	$("#artPickerBody").html(s);
}

function countById(arr, id)
{
	var n = 0;
	for(var i = 0; i < arr.length; i++) if(arr[i][ID] == id) n++;
	return n;
}

function pickArt(id)
{
	var a = cardById[id];
	if(!a) return;

	if(artPickerMode == "replace")
	{
		var done = false;
		if(artPickerTilePending)
		{
			var t = tileTarget();
			if(t && t.arr[t.idx][CARDNO] == a[CARDNO] && t.arr[t.idx][ID] != a[ID]) { t.arr[t.idx] = a; done = true; }
		}
		artPickerTilePending = false;
		if(!done)
		{
			var all = [channelArr, mainArr, colorArr];
			for(var k = 0; k < all.length && !done; k++)
			{
				for(var i = 0; i < all[k].length; i++)
				{
					if(all[k][i][CARDNO] == a[CARDNO] && all[k][i][ID] != a[ID]) { all[k][i] = a; done = true; break; }
				}
			}
		}
		if(!done) { toast("牌組中這張卡已全部是此卡圖"); return; }
		sortMain(); sortColor();
		showAlldeck();
	}
	else
	{
		addDeck({ alt: id });
	}

	$("#big_pic").attr("src", cardImgSrc(a, true)).attr("alt", a[ID]);
	showInfotable(a);
	renderArtPicker();
}

function infoRow(label, value)
{
	return "<tr><td class='label'>" + label + "</td><td>" + value + "</td></tr>";
}

function colorChips(c)
{
	var cl = colorList(c);
	if(cl.length == 0) return "なし";
	return cl.map(function(k) { return "<i class='color-chip' style='background:" + COLOR_HEX[k] + "'></i>" + COLOR_NAME[k]; }).join(" ");
}

function showInfotable(c)
{
	var str = "";
	if(!c)
	{
		str += infoRow("カード番号", "");
		str += infoRow("カード名", "");
		str += infoRow("種類", "");
		$("#infoTable").html(str);
		return;
	}

	str += infoRow("カード番号", escapeHtml(c[ID]) + (isParallel(c) ? " <span style='color:#888;margin-top:0px;'>(" + escapeHtml(c[CARDNO]) + " のパラレル)</span>" : ""));
	str += infoRow("カード名", escapeHtml(c[NAME]));
	str += infoRow("種類", escapeHtml(c[TYPE]));
	if(c[CLASS]) str += infoRow("クラス", escapeHtml(classList(c).join("／")));
	if(c[TYPE] != "チャンネル") str += infoRow("色", colorChips(c));
	if(c[LEVEL] !== "") str += infoRow("Lv", escapeHtml(c[LEVEL]));
	if(c[POWER] !== "") str += infoRow("パワー", escapeHtml(c[POWER]));
	if(c[TAGS]) str += infoRow("タグ", escapeHtml(splitTags(c).join(" ")));
	if(c[LIMITED]) str += infoRow("関連", escapeHtml(c[LIMITED]));

	var notes = [];
	if(c[IRIS] == "1") notes.push("IO");
	if(c[DECKLIMIT] == "1") notes.push("デッキに1枚まで");
	if(notes.length) str += infoRow("<span style='color:#c62828;margin-top:0px;'>制限</span>", escapeHtml(notes.join(" / ")));

	if(c[TEXT]) str += "<tr><td colspan='2'>" + formatText(c[TEXT]) + "</td></tr>";

	var comment = "";
	try { comment = localStorage.getItem(c[CARDNO] + COMMENT_SUFFIX) || ""; } catch(e) {}
	str += "<tr><td colspan='2'><textarea id='comment' placeholder='Comment' style='width: 270px; height: 40px; resize: vertical; vertical-align: middle;'>" + escapeHtml(comment) + "</textarea>" +
		"<button style='vertical-align: middle; margin-left: 6px;' onclick=\"setComment('" + c[CARDNO] + "')\">更新</button>" +
		"<span id='commentMsg' style='font-size: 12px; color: #2e7d32; margin: 0 0 0 6px;'></span></td></tr>";

	$("#infoTable").html(str);
}

function formatText(t)
{
	// 括號內的規則說明文字（リマインダー）不顯示
	t = t.replace(/[\(（][^\)）]*[\)）]/g, "");
	return t.split("\n").filter(function(line) { return line.trim() != ""; }).map(function(line) {
		var s = escapeHtml(line.trim());
		s = s.replace(/【[^】]*】/g, function(m0) {
			if(m0.indexOf("【トリガー：") != 0) return "<b>" + m0 + "</b>";
			// トリガー的顏色加上色塊 icon
			var cols = m0.slice(6, -1).split(/[,、，]/).map(function(k) {
				k = k.trim();
				return COLOR_HEX[k] ? "<i class='color-chip' style='background:" + COLOR_HEX[k] + ";margin:0 2px 0 4px;' title='" + COLOR_NAME[k] + "'></i>" + k : k;
			}).join(",");
			return "<b style='color:#c2185b'>【トリガー：" + cols + "】</b>";
		});
		return s;
	}).join("<br>").replace(/<br>■/g, "<br><br>■");
}

function setComment(no)
{
	try {
		var v = $("#comment").val();
		if(v != "") localStorage.setItem(no + COMMENT_SUFFIX, v);
		else localStorage.removeItem(no + COMMENT_SUFFIX);
		$("#commentMsg").text(v != "" ? "已儲存" : "已刪除");
	} catch(e) {
		$("#commentMsg").text("Failed");
	}
}

/* ========================================================= */
/*  Popup windows                                             */
/* ========================================================= */

function showPopup(containerId)
{
	var el = document.getElementById(containerId);
	el.style.display = "block";
	window.onmousedown = function(e) {
		if(e.target == el) el.style.display = "none";
	};
}

function openWindow(x)
{
	if(x == "view")
	{
		showDeckView();
		showPopup("window-container");
	}
	else
	{
		showList();
		showPopup("window-container-list");
	}
}

function viewRow(title, arr, w, h)
{
	var s = "<div class='view-row'><span class='view-title'>" + title + " (" + arr.length + ")</span>";
	for(var i = 0; i < arr.length; i++)
	{
		var hz = arr[i][HORIZ] == "1";
		s += "<img width='" + (hz ? h * 1.4 : w) + "px' height='" + h + "px' style='object-fit:contain;' src='" + cardImgSrc(arr[i]) + "' alt='' title='" + escapeHtml(arr[i][ID] + " " + arr[i][NAME]) + "'>";
	}
	return s + "</div>";
}

function showDeckView()
{
	var str = "";
	var title = $("#selectDeck").val() || "";
	if(title) str += "<div style='font-size:20px;font-weight:bold;margin-bottom:8px;'>" + escapeHtml(title) + "</div>";
	str += viewRow("チャンネル", channelArr, 172, 172);
	str += viewRow("デッキ", mainArr, 120, 168);
	str += viewRow("カラーカード", colorArr, 86, 120);
	$("#deckView").html(str);
}

function groupList(arr)
{
	var list = [];
	for(var i = 0; i < arr.length; i++)
	{
		var found = false;
		for(var j = 0; j < list.length; j++)
		{
			if(list[j][0][ID] == arr[i][ID]) { list[j][1]++; found = true; break; }
		}
		if(!found) list.push([arr[i], 1]);
	}
	return list;
}

function listTable(title, arr)
{
	var g = groupList(arr);
	var s = "<br><b>" + title + " (" + arr.length + ")</b><br><br><table>";
	for(var i = 0; i < g.length; i++)
	{
		var c = g[i][0];
		var info = c[TYPE] + (c[LEVEL] !== "" ? " Lv" + c[LEVEL] : "") + (c[COLORS] ? " " + c[COLORS] : "");
		s += "<tr><td style='width: 30px;'>" + g[i][1] + "</td><td style='width: 130px;'>" + escapeHtml(c[ID]) + "</td><td style='width: 150px;'>" + escapeHtml(info) + "</td><td>" + escapeHtml(c[NAME]) + "</td></tr>";
	}
	return s + "</table>";
}

function showList()
{
	var str = "<table><tr><td style='vertical-align: top;'>";
	str += listTable("チャンネル", channelArr);
	str += listTable("デッキ", mainArr);
	str += listTable("カラーカード", colorArr);
	str += "</td><td style='vertical-align: top; padding-left: 60px;'>";

	var names = {}, tags = {};
	for(var i = 0; i < mainArr.length; i++)
	{
		var c = mainArr[i];
		if(c[TYPE] == "ライバー") names[c[NAME]] = (names[c[NAME]] || 0) + 1;
		var ts = splitTags(c);
		for(var j = 0; j < ts.length; j++) tags[ts[j]] = (tags[ts[j]] || 0) + 1;
	}
	str += "<br><b>ライバー別</b><br><br><table>";
	for(var k in names) str += "<tr><td style='width: 30px;'>" + names[k] + "</td><td>" + escapeHtml(k) + "</td></tr>";
	str += "</table><br><b>タグ別</b><br><br><table>";
	for(var t in tags) str += "<tr><td style='width: 30px;'>" + tags[t] + "</td><td>" + escapeHtml(t) + "</td></tr>";
	str += "</table></td></tr></table>";
	$("#decklist").html(str);
}

/* ========================================================= */
/*  Deck code / save / load                                   */
/* ========================================================= */

function buildCode()
{
	var ids = function(arr) { return arr.map(function(c) { return c[ID]; }); };
	return ["channel"].concat(ids(channelArr)).join(",") + "\n" +
		["main"].concat(ids(mainArr)).join(",") + "\n" +
		["color"].concat(ids(colorArr)).join(",");
}

function parseCode(text)
{
	var ch = [], m = [], col = [], unknown = [];
	var lines = String(text || "").replace(/\r/g, "").split("\n");
	for(var i = 0; i < lines.length; i++)
	{
		var parts = lines[i].split(",").map(function(x) { return x.trim(); }).filter(function(x) { return x != ""; });
		if(parts.length == 0) continue;
		parts.shift();
		for(var j = 0; j < parts.length; j++)
		{
			var c = cardById[parts[j]];
			if(!c) { unknown.push(parts[j]); continue; }
			if(c[TYPE] == "チャンネル") ch.push(c);
			else if(c[TYPE] == "カラー") col.push(c);
			else m.push(c);
		}
	}
	return { channel: ch, main: m, color: col, unknown: unknown };
}

function applyCode(text)
{
	var r = parseCode(text);
	channelArr = r.channel.slice(0, CHANNEL_MAX);
	mainArr = r.main.slice(0, MAIN_MAX);
	colorArr = [];
	for(var i = 0; i < r.color.length; i++)
	{
		if(!colorArr.some(function(x) { return x[COLORS] == r.color[i][COLORS]; })) colorArr.push(r.color[i]);
	}
	sortMain(); sortColor();
	showAlldeck();
	if(r.unknown.length) toast("不明なカード番号: " + r.unknown.join(", "));
}

function openCodeWindow()
{
	$("#textCode").val(buildCode());
	$("#deckTitle").val($("#selectDeck").val() || $("#deckTitle").val() || "Simple Deck");
	$("#deckStr").html("&emsp;");
	showPopup("window-container-code");
}

function loadFromCode()
{
	applyCode($("#textCode").val());
	$("#deckStr").html("Deck code loaded.");
}

function downloadDeck()
{
	var content = buildCode();
	$("#textCode").val(content);
	var blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
	var a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.setAttribute('download', ($("#deckTitle").val() || "deck") + ".csv");
	a.click();
}

function readSingleFile(evt)
{
	var f = evt.target.files[0];
	if(!f) { alert("Failed to load file"); return; }
	$("#deckTitle").val(f.name.replace(/\.(csv|txt)$/i, ""));
	var r = new FileReader();
	r.onload = function(e) {
		$("#textCode").val(e.target.result);
		applyCode(e.target.result);
		$("#deckStr").html("Deck file loaded.");
	};
	r.readAsText(f);
	$("#fileinput").val("");
}

function copyClipboard()
{
	var t = document.querySelector('#textCode');
	t.select();
	try {
		if(navigator.clipboard) navigator.clipboard.writeText(t.value);
		else document.execCommand('copy');
	} catch(e) { document.execCommand('copy'); }
	$("#deckStr").html("Deck code copied!");
}

function saveDeckNameList()
{
	try { localStorage.setItem(DECK_LIST_KEY, JSON.stringify(deckNamelist)); } catch(e) {}
}

function onloaddeck()
{
	try {
		deckNamelist = JSON.parse(localStorage.getItem(DECK_LIST_KEY)) || [];
	} catch(e) {
		deckNamelist = [];
	}
	updateDecklist("");
}

function updateDecklist(select)
{
	var str = "<option value=''>--Select Deck--</option>";
	for(var i = 0; i < deckNamelist.length; i++)
	{
		var n = escapeHtml(deckNamelist[i]);
		str += "<option value='" + n + "'" + (select == deckNamelist[i] ? " selected" : "") + ">" + n + "</option>";
	}
	$("#selectDeck").html(str);
}

function selectDeck()
{
	var deck = $("#selectDeck").val();
	if(!deck) { dataInit(); return; }
	var code = "";
	try { code = localStorage.getItem(DECK_KEY_PREFIX + deck) || ""; } catch(e) {}
	applyCode(code);
}

function addDecklist()
{
	var title = $.trim($("#deckTitle").val());
	if(title == "") { alert("Do not set empty string as title."); return; }

	var exists = deckNamelist.indexOf(title) != -1;
	if(exists && !confirm("Deck exist. Do you want to overwrite it?")) return;

	applyCode($("#textCode").val());
	try { localStorage.setItem(DECK_KEY_PREFIX + title, buildCode()); } catch(e) { alert("Failed to save deck."); return; }
	if(!exists) deckNamelist.push(title);
	saveDeckNameList();
	updateDecklist(title);
	$("#deckStr").html("Deck has been added.");
}

function deletedecklist()
{
	var deck = $("#selectDeck").val();
	if(!deck) return;
	if(!confirm("It will delete this deck. Are you sure?")) return;
	try { localStorage.removeItem(DECK_KEY_PREFIX + deck); } catch(e) {}
	var idx = deckNamelist.indexOf(deck);
	if(idx != -1) deckNamelist.splice(idx, 1);
	saveDeckNameList();
	updateDecklist("");
	dataInit();
}

function resetAllDecks()
{
	if(!confirm("Delete ALL saved decks? This cannot be undone.")) return;
	for(var i = 0; i < deckNamelist.length; i++)
	{
		try { localStorage.removeItem(DECK_KEY_PREFIX + deckNamelist[i]); } catch(e) {}
	}
	deckNamelist = [];
	saveDeckNameList();
	updateDecklist("");
	$("#deckStr").html("All saved decks were deleted.");
}

/* ========================================================= */
/*  Comment manager                                           */
/* ========================================================= */

function collectCurrentComments()
{
	var obj = {};
	try {
		for(var i = 0; i < localStorage.length; i++)
		{
			var k = localStorage.key(i);
			if(k && k.length > COMMENT_SUFFIX.length && k.slice(-COMMENT_SUFFIX.length) == COMMENT_SUFFIX)
			{
				obj[k.slice(0, -COMMENT_SUFFIX.length)] = localStorage.getItem(k);
			}
		}
	} catch(e) {}
	return obj;
}

function openCommentManager()
{
	$("#textCommentCode").val(JSON.stringify(collectCurrentComments(), null, 2));
	$("#commentStr").html("&emsp;");
	showPopup("window-container-comment");
}

function applyCommentText()
{
	var obj;
	try { obj = JSON.parse($("#textCommentCode").val()); } catch(e) { $("#commentStr").html("Invalid JSON."); return; }
	var n = 0;
	for(var k in obj)
	{
		if(!artsByNo[k]) continue;
		try {
			if(obj[k]) localStorage.setItem(k + COMMENT_SUFFIX, String(obj[k]));
			else localStorage.removeItem(k + COMMENT_SUFFIX);
			n++;
		} catch(e) {}
	}
	$("#commentStr").html(n + " comment(s) applied.");
}

function downloadCommentBlob()
{
	var content = JSON.stringify(collectCurrentComments(), null, 2);
	var blob = new Blob([content], { type: "text/plain;charset=utf-8;" });
	var a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.setAttribute('download', "nijisanji_comment.json");
	a.click();
}

function copyCommentClipboard()
{
	var t = document.querySelector('#textCommentCode');
	t.select();
	try {
		if(navigator.clipboard) navigator.clipboard.writeText(t.value);
		else document.execCommand('copy');
	} catch(e) { document.execCommand('copy'); }
	$("#commentStr").html("Comment copied!");
}

function readSingleCommentFile(evt)
{
	var f = evt.target.files[0];
	if(!f) return;
	var r = new FileReader();
	r.onload = function(e) {
		$("#textCommentCode").val(e.target.result);
		applyCommentText();
	};
	r.readAsText(f);
	$("#commentFileinput").val("");
}

function resetAllComments()
{
	if(!confirm("Delete ALL comments? This cannot be undone.")) return;
	var obj = collectCurrentComments();
	for(var k in obj)
	{
		try { localStorage.removeItem(k + COMMENT_SUFFIX); } catch(e) {}
	}
	$("#textCommentCode").val("{}");
	$("#commentStr").html("All comments were deleted.");
}

/* ========================================================= */
/*  Dark mode                                                 */
/* ========================================================= */

function updateDarkModeButton()
{
	var btn = document.getElementById('darkModeToggle');
	if(btn) btn.textContent = document.body.classList.contains('dark-mode') ? '☀ Light' : '🌙 Dark';
}

function swapImageForDarkMode(img, isDark)
{
	var src = img.getAttribute('src');
	if(!src || src.indexOf("img/") != 0) return;
	var pairs = [["empty.jpg", "empty_black.jpg"], ["cancel_icon.png", "cancel_icon_black.png"], ["larrow.png", "larrow_black.png"], ["rarrow.png", "rarrow_black.png"]];
	for(var i = 0; i < pairs.length; i++)
	{
		if(isDark && src == "img/" + pairs[i][0]) { img.setAttribute('src', "img/" + pairs[i][1]); return; }
		if(!isDark && src == "img/" + pairs[i][1]) { img.setAttribute('src', "img/" + pairs[i][0]); return; }
	}
}

function applyDarkModeImages()
{
	var isDark = document.body.classList.contains('dark-mode');
	var imgs = document.getElementsByTagName('img');
	for(var i = 0; i < imgs.length; i++) swapImageForDarkMode(imgs[i], isDark);
}

function toggleDarkMode()
{
	document.body.classList.toggle('dark-mode');
	var isDark = document.body.classList.contains('dark-mode');
	try { localStorage.setItem('nj_dark_mode', isDark ? '1' : '0'); } catch(e) {}
	updateDarkModeButton();
	updateChartsTheme();
	applyDarkModeImages();
}

/* ========================================================= */
/*  About                                                     */
/* ========================================================= */

function showVersion()
{
	var str = "";
	str += "NIJISANJI 7 Colors Card Game Deck Builder\n";
	str += "(based on WIXOSS_deckeditor by ZZZ)\n";
	str += "\n";
	str += "20261222 v1.07\n";
	str += "1.搜尋頁卡片庫：禁止卡加紅色實線框、制限卡加橘色虛線框\n";
	str += "\n20261222 v1.06\n";
	str += "1.手機版牌組列展開時縮小高度\n";
	str += "\n20261222 v1.05\n";
	str += "1.search/ 卡片搜尋頁新增組牌功能：底部可收合牌組列，牌組與 index.html 共用 (NJDeckNameList)；點卡加入／長按看詳細／長按牌組內的卡換異圖；匯出顯示 Deck Code，匯入貼上 Deck Code\n";
	str += "\n";
	str += "20261222 v1.04\n";
	str += "1.search/ 搜尋頁：新增「返回 Card Search」連結與「安裝 App」按鈕 (含手動安裝步驟)\n";
	str += "\n";
	str += "20261222 v1.03\n";
	str += "1.新增 search/index.html：手機友善的卡片搜尋頁 (可安裝成 App)，含搜尋語法、篩選面板、異圖切換、註解 (與組牌器共用)\n";
	str += "2.搜尋頁橫向卡自動旋轉填滿縮圖格；詳情頁不顯示レアリティ／イラスト／商品\n";
	str += "3.與官方カード検索再確認卡表 (2026-12-22)：441 張，內容無差異\n";
	str += "\n";
	str += "20261216 v1.02\n";
	str += "1.卡表更新 (2026-12-16 官方カード検索)：441 張含パラレル／197 種，BP01 補齊 47 張 (010、011、020、092～095、100、109～118、120～122 及其パラレル)\n";
	str += "2.新增 BP01 カラーカード C★ (NJ-BP01-C01～C07)，視為同色 NJ-SD-Cxx 的異圖\n";
	str += "3.支援雙クラス チャンネル (おせき班 太陽／星、さくゆい 月／彗星)：クラス篩選與「チャンネルと同じクラスのみ」任一符合即可\n";
	str += "4.「7色を入れる」只放入本體，不會連異圖一起放\n";
	str += "5.更新卡表工具：BP01 カラーカード C★ 歸為異圖、換行統一、PRODUCT_LIST 輸出発売日\n";
	str += "\n";
	str += "20261209 v1.01\n";
	str += "1.點預覽大圖開啟異圖選擇視窗：加入／替換每點一次處理 1 張，視窗不關閉\n";
	str += "2.資料表移除レアリティ、イラスト、収録；搜尋移除レアリティ篩選、クラス不顯示讀音\n";
	str += "3.圓餅圖標示張數\n";
	str += "4.搜尋移除「パラレルも表示」（異圖改由點大圖選擇），新增「IOのみ」\n";
	str += "5.效果文字不顯示括號內的規則說明，資料表不顯示フレーバーテキスト\n";
	str += "6.【トリガー】的顏色加上色塊 icon\n";
	str += "7.兩個以上效果(■)之間空一行\n";
	str += "\n";
	str += "20261209 v1.00\n";
	str += "1.First release.\n";
	str += "2.收錄 BP01 COLORS IGNITION 虹の幕開け、SD01～SD04 スターターデッキ、カラーカード (含パラレル共 387 張)\n";
	str += "3.構築：チャンネル1／デッキ50／カラーカード7 (7色各1)、同卡號 " + SAME_CARD_MAX + " 枚 (暫定)、「デッキに1枚」卡 1 枚\n";
	str += "\n";
	str += "資料・卡圖來源: NIJISANJI 7 Colors Card Game 公式カード検索\n";

	alert(str);
}

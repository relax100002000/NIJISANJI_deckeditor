/* NIJISANJI 7 Colors カード検索 — 統一規則：沒選＝不限制、選了＝只要這些；同組 OR、跨組 AND */
'use strict';
(function(){
var THEME_KEY = 'njsearch_theme', PAGE_SIZE = 60, CMT = '_NJcomment';
var results = [], shown = 0, currentIdx = -1;
function el(id){ return document.getElementById(id); }
function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function norm(s){ return String(s).normalize('NFKC').toUpperCase(); }
function thumb(c){ return IMG_BASE + 'thumb/' + c[ID] + '.png'; }
function full(c){ return IMG_BASE + c[ID] + '.png'; }

var COLOR_ORDER = ['R','O','Y','G','B','I','V'];
var COLOR_NAME = {'R':'赤','O':'橙','Y':'黄','G':'緑','B':'青','I':'藍','V':'紫'};
var COLOR_HEX = {'R':'#e53935','O':'#fb8c00','Y':'#fdd835','G':'#43a047','B':'#1e88e5','I':'#3949ab','V':'#8e24aa'};
var CLASS_ORDER = ['太陽','月','彗星','星'];
var CLASS_RUBY = {'太陽':'ソル','月':'ルナ','彗星':'コメット','星':'ステラ'};
var TYPE_ORDER = ['チャンネル','ライバー','イベント','ステージ','カラー'];
var NO_COLOR = '色なし';

/* ===== 資料整理：同卡號的パラレル歸為異圖 ===== */
var ARTS = {};
cardData.forEach(function(c){ (ARTS[c[CARDNO]] = ARTS[c[CARDNO]] || []).push(c); });
function splitBar(s){ return s ? s.split('|') : []; }
var BASE = cardData.filter(function(c){ return c[ID] == c[CARDNO]; });
var CARDS = BASE.map(function(c, i){
	var cols = c[COLORS] ? c[COLORS].split('') : [];
	return {
		c: c, idx: i,
		v: {
			type: [c[TYPE]],
			cls: splitBar(c[CLASS]),
			color: c[TYPE] == 'カラー' ? cols : (cols.length ? cols : [NO_COLOR]),
			level: c[LEVEL] !== '' ? [c[LEVEL]] : [],
			tag: splitBar(c[TAGS]),
			flag: (c[IRIS] == '1' ? ['IO'] : []).concat(c[DECKLIMIT] == '1' ? ['デッキに1枚'] : []),
			set: [c[PRODUCT]]
		},
		power: c[POWER] !== '' ? +c[POWER] : null,
		level: c[LEVEL] !== '' ? +c[LEVEL] : null,
		hay: ''
	};
});

/* ===== 條件組定義 ===== */
function ordered(pref, all){ return pref.filter(function(v){ return all.indexOf(v) != -1; }).concat(all.filter(function(v){ return pref.indexOf(v) == -1; })); }
function allValues(key){ var a = []; CARDS.forEach(function(x){ x.v[key].forEach(function(v){ if(a.indexOf(v) == -1) a.push(v); }); }); return a; }
var SET_NAME = {}; PRODUCT_LIST.forEach(function(p){ SET_NAME[p[0]] = p[1]; });
var labelHtmlC = {}; COLOR_ORDER.forEach(function(k){ labelHtmlC[k] = '<i class="color-chip" style="background:' + COLOR_HEX[k] + '"></i>' + COLOR_NAME[k]; });
labelHtmlC[NO_COLOR] = '<i class="color-chip" style="background:#b0b0b0"></i>' + NO_COLOR;
var labelHtmlK = {}; CLASS_ORDER.forEach(function(k){ labelHtmlK[k] = k + ' <small>' + CLASS_RUBY[k] + '</small>'; });
function numSort(a, b){ return +a - +b; }

function typesSel(){ return state.sel.type; }
function typeAllows(list){ var s = typesSel(); return !s.length || s.some(function(t){ return list.indexOf(t) != -1; }); }

var FACETS = [
	{key:'type', label:'カード種類', values: TYPE_ORDER},
	{key:'cls', label:'クラス', values: CLASS_ORDER, labelHtml: labelHtmlK, modal:'km', show:function(){ return typeAllows(['チャンネル','ライバー','イベント','ステージ']); }, ctx:'カラー以外'},
	{key:'color', label:'色', values: COLOR_ORDER.concat([NO_COLOR]), colorMode:true, labelHtml: labelHtmlC, modal:'cm'},
	{key:'level', label:'レベル', values: allValues('level').sort(numSort), show:function(){ return typeAllows(['ライバー','イベント','ステージ']); }, ctx:'ライバー・イベント・ステージ'},
	{key:'power', label:'パワー', range:true, show:function(){ return typeAllows(['ライバー']); }, ctx:'ライバー'},
	{key:'tag', label:'タグ', values: allValues('tag'), scroll:true, modal:'tm'},
	{key:'flag', label:'制限・IO', values:['IO','デッキに1枚']},
	{key:'set', label:'商品', values: ordered(PRODUCT_LIST.map(function(p){ return p[0]; }), allValues('set')), labelOf:function(v){ return esc(v) + (SET_NAME[v] ? ' <small>' + esc(SET_NAME[v]) + '</small>' : ''); }}
];
var MODE_HINT = {any:'任一：具有任一個所選項目即可。', all:'全部：所選項目都要有，可以多出其他項目。', exact:'完全一致：剛好就是所選項目，不能多也不能少。'};
function facet(key){ return FACETS.filter(function(f){ return f.key == key; })[0]; }
function visible(f){ return !f.show || f.show(); }

/* ===== 狀態（同步到網址） ===== */
var state = {q:'', sel:{}, mode:{cls:'any', color:'any', tag:'any'}, range:{power:[null,null]}, sort:'id', dir:1};
FACETS.forEach(function(f){ if(!f.range) state.sel[f.key] = []; });

function toURL(){
	var p = new URLSearchParams();
	if(state.q) p.set('q', state.q);
	FACETS.forEach(function(f){
		if(f.range){ var r = state.range[f.key]; if(r[0] != null || r[1] != null) p.set(f.key, (r[0] != null ? r[0] : '') + '~' + (r[1] != null ? r[1] : '')); }
		else if(state.sel[f.key].length) p.set(f.key, state.sel[f.key].join(','));
	});
	FACETS.forEach(function(f){ if(f.modal && state.mode[f.key] != 'any') p.set(f.modal, state.mode[f.key]); });
	if(state.sort != 'id') p.set('sort', state.sort);
	if(state.dir < 0) p.set('dir', 'desc');
	var s = p.toString();
	history.replaceState(history.state, '', location.pathname + (s ? '?' + s : ''));
}
function fromURL(){
	var p = new URLSearchParams(location.search);
	state.q = p.get('q') || '';
	FACETS.forEach(function(f){
		var v = p.get(f.key); if(!v) return;
		if(f.range){ var m = v.split('~'); state.range[f.key] = [m[0] ? +m[0] : null, m[1] ? +m[1] : null]; }
		else state.sel[f.key] = v.split(',').filter(function(x){ return f.values.indexOf(x) != -1; });
	});
	FACETS.forEach(function(f){ if(f.modal){ var mv = p.get(f.modal); state.mode[f.key] = (mv == 'all' || mv == 'exact') ? mv : 'any'; } });
	state.sort = p.get('sort') || 'id';
	state.dir = p.get('dir') == 'desc' ? -1 : 1;
}

/* ===== 關鍵字＋語法（類 Scryfall） =====
 * 一般字：空格＝且、-字＝排除、"片語"
 * 欄位：名:/n:  文:/o:  ID:  註:  絵:/illust:（イラスト）  タグ:/tag:
 * 顏色 c：r赤 o橙 y黄 g緑 b青 i藍 v紫（也可直接打 赤青）
 *   c:r 含赤  c=r 剛好赤  c<=rb 只用赤青以內  c!=r 不是剛好赤
 * 數值 lv / pow：= : > >= < <=
 * t:ライバー（種類）  cl:太陽（クラス）  s:BP01（商品）
 * is:/has: io limit
 */
var FIELD_ALIAS = {'名':'name','NAME':'name','N':'name','文':'text','TEXT':'text','O':'text','ID':'id','註':'memo','MEMO':'memo','絵':'illust','ILLUST':'illust','タグ':'tag','TAG':'tag'};
var COLOR_LETTER = {'R':'R','O':'O','Y':'Y','G':'G','B':'B','I':'I','V':'V','赤':'R','橙':'O','黄':'Y','緑':'G','青':'B','藍':'I','紫':'V'};
var KEY_ALIAS = {'C':'color','COLOR':'color','色':'color','LV':'level','LEVEL':'level','LVL':'level','POW':'power','POWER':'power','P':'power',
	'T':'type','TYPE':'type','CL':'cls','CLASS':'cls','S':'set','SET':'set','IS':'is','HAS':'is'};
function parseColors(v){
	var out = [], s = norm(v);
	s = s.split(/[,、]/).length > 1 ? s.split(/[,、]/) : s.split('');
	for(var i = 0; i < s.length; i++){ var c = COLOR_LETTER[s[i]]; if(!c) return null; if(out.indexOf(c) == -1) out.push(c); }
	return out.length ? out : null;
}
function setCompare(op, have, want){
	var hasAll = want.every(function(w){ return have.indexOf(w) != -1; });
	var within = have.length > 0 && have.every(function(h){ return want.indexOf(h) != -1; });
	if(op == ':' || op == '>=') return hasAll;
	if(op == '=') return hasAll && have.length == want.length;
	if(op == '!=') return !(hasAll && have.length == want.length);
	if(op == '<=') return within;
	if(op == '>') return hasAll && have.length > want.length;
	if(op == '<') return within && have.length < want.length;
	return false;
}
function numCompare(op, v, n){
	if(v == null || isNaN(v)) return false;
	if(op == ':' || op == '=') return v == n;
	if(op == '!=') return v != n;
	if(op == '>') return v > n; if(op == '>=') return v >= n;
	if(op == '<') return v < n; if(op == '<=') return v <= n;
	return false;
}
function buildSyntax(key, op, val){
	var k = KEY_ALIAS[norm(key)];
	if(!k) return null;
	if(k == 'color'){ var cs = parseColors(val); if(!cs) return null; return function(x){ return setCompare(op, x.v.color.filter(function(c){ return c != NO_COLOR; }), cs); }; }
	if(k == 'level' || k == 'power'){
		var n = +val; if(isNaN(n) || val === '') return null;
		return function(x){ return numCompare(op, x[k], n); };
	}
	if(op != ':' && op != '=') return null;
	var w = norm(val);
	if(k == 'type') return function(x){ return norm(x.c[TYPE]).indexOf(w) != -1; };
	if(k == 'cls') return function(x){ return x.v.cls.some(function(s){ return norm(s) == w || norm(CLASS_RUBY[s]) == w; }); };
	if(k == 'set') return function(x){ return norm(x.c[PRODUCT]) == w || norm(x.c[ID]).indexOf(w) != -1; };
	if(k == 'is'){
		var IS = {'IO': function(x){ return x.c[IRIS] == '1'; }, 'LIMIT': function(x){ return x.c[DECKLIMIT] == '1'; }};
		IS['制限'] = IS.LIMIT;
		return IS[w] || null;
	}
	return null;
}
function parseQuery(q){
	var out = [], re = /(-?)(?:"([^"]*)"|(\S+))/g, m;
	while((m = re.exec(q))){
		var neg = m[1] == '-';
		if(m[2] != null){ var ph = norm(m[2]); if(ph) out.push({neg: neg, field: null, word: ph}); continue; }
		var tok = m[3];
		var sm = tok.match(/^([^\s:：=<>!]+)(>=|<=|!=|=|:|：|>|<)(.+)$/);
		if(sm){
			var op = sm[2] == '：' ? ':' : sm[2], val = sm[3].replace(/^"|"$/g, '');
			var test = buildSyntax(sm[1], op, val);
			if(test){ out.push({neg: neg, test: test}); continue; }
			var field = (op == ':') ? FIELD_ALIAS[norm(sm[1])] : null;
			if(field){ out.push({neg: neg, field: field, word: norm(val)}); continue; }
		}
		var word = norm(tok);
		if(word) out.push({neg: neg, field: null, word: word});
	}
	return out;
}
function hay(x, field, comments){
	var c = x.c;
	if(field == 'name') return norm(c[NAME]);
	if(field == 'id') return norm(c[CARDNO]);
	if(field == 'memo') return norm(comments[c[CARDNO]] || '');
	if(field == 'text') return norm(c[TEXT]);
	if(field == 'illust') return norm(ARTS[c[CARDNO]].map(function(a){ return a[ILLUST]; }).join('\u0001'));
	if(field == 'tag') return norm(c[TAGS]);
	if(!x.hay) x.hay = norm([c[ID], c[NAME], c[TEXT], c[TAGS], c[LIMITED], ARTS[c[CARDNO]].map(function(a){ return a[ILLUST]; }).join(' '), c[TYPE], c[CLASS], c[FLAVOR]].join('\u0001'));
	return x.hay + '\u0001' + norm(comments[c[CARDNO]] || '');
}
function textPass(x, terms, comments){
	for(var i = 0; i < terms.length; i++){
		var t = terms[i], hit;
		if(t.test) hit = t.test(x);
		else hit = hay(x, t.field, comments).indexOf(t.word) != -1;
		if(hit == t.neg) return false;
	}
	return true;
}

/* ===== 篩選（含各選項的張數） ===== */
function facetPass(f, x){
	if(f.range){
		var r = state.range[f.key], v = x[f.key];
		if(r[0] == null && r[1] == null) return true;
		if(v == null) return false;
		return (r[0] == null || v >= r[0]) && (r[1] == null || v <= r[1]);
	}
	var sel = state.sel[f.key];
	if(!sel.length) return true;
	var vals = x.v[f.key];
	if(f.modal && state.mode[f.key] == 'all') return sel.every(function(s){ return vals.indexOf(s) != -1; });
	if(f.modal && state.mode[f.key] == 'exact') return vals.length == sel.length && sel.every(function(s){ return vals.indexOf(s) != -1; });
	return sel.some(function(s){ return vals.indexOf(s) != -1; });
}
function isActive(f){
	if(!visible(f)) return false;
	if(f.range){ var r = state.range[f.key]; return r[0] != null || r[1] != null; }
	return state.sel[f.key].length > 0;
}
var counts = {};
function compute(){
	var terms = parseQuery(state.q), comments = {};
	if(terms.length){ for(var k = 0; k < localStorage.length; k++){ var key = localStorage.key(k); if(key && key.slice(-CMT.length) == CMT) comments[key.slice(0, -CMT.length)] = localStorage.getItem(key) || ''; } }
	var act = FACETS.filter(isActive), out = [];
	counts = {}; FACETS.forEach(function(f){ counts[f.key] = {}; });
	function add(f, x){ if(f.range) return; x.v[f.key].forEach(function(v){ counts[f.key][v] = (counts[f.key][v] || 0) + 1; }); }
	CARDS.forEach(function(x){
		if(terms.length && !textPass(x, terms, comments)) return;
		var fails = [];
		for(var i = 0; i < act.length && fails.length < 2; i++) if(!facetPass(act[i], x)) fails.push(act[i]);
		if(!fails.length){ out.push(x); FACETS.forEach(function(f){ add(f, x); }); }
		else if(fails.length == 1) add(fails[0], x);
	});
	var s = state.sort, d = state.dir;
	if(s != 'id' || d < 0){
		var key = {id:function(x){ return x.idx; }, level:function(x){ return x.level; }, power:function(x){ return x.power; }, name:function(x){ return x.c[NAME]; },
			cls:function(x){ var i = CLASS_ORDER.indexOf(x.v.cls[0]); return i == -1 ? 9 : i; }}[s];
		out.sort(function(a, b){
			var va = key(a), vb = key(b);
			if(va == null && vb == null) return a.idx - b.idx;
			if(va == null) return 1; if(vb == null) return -1;
			var r = typeof va == 'string' ? va.localeCompare(vb, 'ja') : (va == vb ? 0 : va < vb ? -1 : 1);
			return r ? r * d : a.idx - b.idx;
		});
	}
	return out;
}

/* ===== 畫面 ===== */
function chipHtml(f, v){
	var on = state.sel[f.key].indexOf(v) != -1, n = counts[f.key][v] || 0;
	var label = f.labelHtml && f.labelHtml[v] ? f.labelHtml[v] : f.labelOf ? f.labelOf(v) : esc(v);
	var cls = 'chip' + (!n && !on ? ' zero' : '');
	return '<label class="' + cls + '"><input type="checkbox" data-f="' + f.key + '" value="' + esc(v) + '"' + (on ? ' checked' : '') + '><span>' + label + ' <span class="n">' + n + '</span></span></label>';
}
function renderFacets(){
	var scrolls = {}; document.querySelectorAll('#facets .chips.scroll').forEach(function(e){ scrolls[e.dataset.f] = e.scrollTop; });
	var html = '<div class="helpbox">每一組：<b>沒選＝不限制</b>，選了＝只要這些。同組任一符合，不同組要同時符合。數字＝符合其他條件、且具有該選項的張數（0 的選項會變淡）。異圖（パラレル）併入同一張卡，詳情頁可切換。<br>' +
		'<details><summary><b>搜尋框語法</b>（可和下方條件一起用）</summary>' +
		'空格＝且，<code>-字</code>＝排除，<code>"…"</code>＝片語；<code>名:</code> <code>文:</code> <code>ID:</code> <code>註:</code> <code>絵:</code> <code>タグ:</code> 指定欄位<br>' +
		'<b>顏色</b> <code>c</code>：r赤 o橙 y黄 g緑 b青 i藍 v紫（也可打 <code>c:赤青</code>）<br>' +
		'　<code>c:r</code> 含赤　<code>c=r</code> 剛好赤　<code>c=rb</code> 剛好赤青　<code>c<=rb</code> 赤青以內　<code>c!=r</code><br>' +
		'<b>數值</b> <code>lv</code> <code>pow</code>：<code>= > >= < <=</code>，例 <code>lv<=2</code> <code>pow>=8000</code><br>' +
		'<code>t:ライバー</code> 種類　<code>cl:太陽</code> クラス　<code>s:BP01</code> 商品<br>' +
		'<code>is:io</code> <code>is:limit</code>（前面加 <code>-</code> 為否定）</details></div>';
	FACETS.forEach(function(f){
		if(!visible(f)) return;
		var sub = f.ctx ? '<span class="sub">（' + f.ctx + '）</span>' : '';
		var clr = isActive(f) ? '<button data-clear="' + f.key + '">清除</button>' : '';
		html += '<div class="fgroup' + (f.ctx && typesSel().length ? ' ctx' : '') + '"><div class="hd"><h3>' + f.label + sub + '</h3>' + clr + '</div>';
		if(f.range){
			var r = state.range[f.key];
			html += '<div class="range"><input type="number" inputmode="numeric" data-r="' + f.key + '" data-i="0" placeholder="最小" value="' + (r[0] != null ? r[0] : '') + '">〜' +
				'<input type="number" inputmode="numeric" data-r="' + f.key + '" data-i="1" placeholder="最大" value="' + (r[1] != null ? r[1] : '') + '"></div>';
		} else {
			html += '<div class="chips' + (f.scroll ? ' scroll' : '') + '" data-f="' + f.key + '">' + f.values.map(function(v){ return chipHtml(f, v); }).join('') + '</div>';
			if(f.modal){ var md = state.mode[f.key]; html += '<div class="coloropts"><div class="seg small"><span class="seglabel">比對</span><button data-mf="' + f.key + '" data-mode="any" class="' + (md == 'any' ? 'on' : '') + '">任一</button><button data-mf="' + f.key + '" data-mode="all" class="' + (md == 'all' ? 'on' : '') + '">全部</button><button data-mf="' + f.key + '" data-mode="exact" class="' + (md == 'exact' ? 'on' : '') + '">完全一致</button></div></div>' + '<div class="note">' + MODE_HINT[md] + '</div>'; }
		}
		html += '</div>';
	});
	el('facets').innerHTML = html;
	document.querySelectorAll('#facets .chips.scroll').forEach(function(e){ if(scrolls[e.dataset.f]) e.scrollTop = scrolls[e.dataset.f]; });
}
function renderActive(){
	var html = '', n = 0;
	FACETS.forEach(function(f){
		if(!isActive(f)) return;
		var txt;
		if(f.range){ var r = state.range[f.key]; txt = (r[0] != null ? r[0] : '') + '〜' + (r[1] != null ? r[1] : ''); }
		else { var md = f.modal ? state.mode[f.key] : 'any'; txt = state.sel[f.key].map(function(v){ return esc(f.key == 'color' && COLOR_NAME[v] ? COLOR_NAME[v] : v); }).join(md == 'any' ? '／' : '＋') + (md == 'exact' ? ' のみ' : ''); }
		html += '<button class="achip" data-rm="' + f.key + '"><i>' + f.label + '</i><b>' + txt + '</b><span class="x">✕</span></button>'; n++;
	});
	if(n > 1) html += '<button class="achip clearall" id="chipClearAll">全部清除</button>';
	el('activeChips').innerHTML = html;
	var b = el('filterBadge'); b.hidden = !n; b.textContent = n;
}
function cardTile(x, i){
	var c = x.c, h = c[HORIZ] == '1' ? ' horiz' : '';
	return '<button class="card" data-idx="' + i + '"><div class="imgwrap' + h + '"><img loading="lazy" decoding="async" src="' + esc(thumb(c)) + '" alt=""></div>' +
		'<div class="cap"><div class="cid">' + esc(c[ID]) + '</div><div class="cname">' + esc(c[NAME]) + '</div></div></button>';
}
var RES = [];
function renderMore(){
	if(shown >= results.length) return;
	var end = Math.min(shown + PAGE_SIZE, results.length), html = '';
	for(var i = shown; i < end; i++) html += cardTile(RES[i], i);
	el('grid').insertAdjacentHTML('beforeend', html);
	shown = end;
}
function run(keepScroll){
	RES = compute();
	results = RES.map(function(x){ return x.c; });
	shown = 0;
	el('grid').innerHTML = results.length ? '' : '<div class="empty">沒有符合條件的卡片</div>';
	renderMore();
	el('count').textContent = results.length + ' / ' + CARDS.length + ' 張（不含異圖）';
	el('count2').textContent = results.length;
	el('sort').value = state.sort; el('dir').textContent = state.dir > 0 ? '↑' : '↓';
	renderActive();
	if(el('filterSheet').classList.contains('open')) renderFacets();
	toURL();
	if(!keepScroll) window.scrollTo(0, 0);
}
var timer = null;
function runLater(){ clearTimeout(timer); timer = setTimeout(run, 200); }

function clearFacet(key){ var f = facet(key); if(f.range) state.range[key] = [null, null]; else state.sel[key] = []; if(f.modal) state.mode[key] = 'any'; }
function clearAll(){ FACETS.forEach(function(f){ clearFacet(f.key); }); }

/* ===== 事件 ===== */
el('facets').addEventListener('change', function(e){
	var t = e.target;
	if(t.dataset.f){
		var s = state.sel[t.dataset.f], i = s.indexOf(t.value);
		if(t.checked && i == -1) s.push(t.value);
		if(!t.checked && i != -1) s.splice(i, 1);
		var f = facet(t.dataset.f); s.sort(function(a, b){ return f.values.indexOf(a) - f.values.indexOf(b); });
		run(true);
	} else if(t.dataset.r){
		state.range[t.dataset.r][+t.dataset.i] = t.value === '' ? null : +t.value;
		run(true);
	}
});
el('facets').addEventListener('click', function(e){
	var m = e.target.closest('[data-mode]'), c = e.target.closest('[data-clear]');
	if(m){ state.mode[m.dataset.mf] = m.dataset.mode; run(true); }
	if(c){ clearFacet(c.dataset.clear); run(true); }
});
el('activeChips').addEventListener('click', function(e){
	var b = e.target.closest('.achip'); if(!b) return;
	if(b.id == 'chipClearAll') clearAll(); else clearFacet(b.dataset.rm);
	run();
});
el('clearAll').addEventListener('click', function(){ clearAll(); run(true); });
el('q').addEventListener('input', function(){ state.q = this.value; el('searchbox').classList.toggle('has', !!this.value); runLater(); });
el('q').addEventListener('keydown', function(e){ if(e.key == 'Enter'){ this.blur(); run(); } });
el('clearText').addEventListener('click', function(){ el('q').value = state.q = ''; el('searchbox').classList.remove('has'); run(); });
el('sort').addEventListener('change', function(){ state.sort = this.value; state.dir = (this.value == 'power') ? -1 : 1; run(); });
el('dir').addEventListener('click', function(){ state.dir = -state.dir; run(); });
el('shareBtn').addEventListener('click', function(){
	var b = this;
	(navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(function(){ b.textContent = '✓'; }, function(){ prompt('網址', location.href); }).then(function(){ setTimeout(function(){ b.textContent = '🔗'; }, 1200); });
});
el('filterBtn').addEventListener('click', function(){ renderFacets(); openSheet('filterSheet'); });
el('grid').addEventListener('click', function(e){ var t = e.target.closest('.card'); if(t) showDetail(+t.dataset.idx); });
new IntersectionObserver(function(en){ if(en[0].isIntersecting) renderMore(); }, {rootMargin: '800px'}).observe(el('sentinel'));

var openStack = [];
function openSheet(id){ var s = el(id); if(!s.classList.contains('open')){ s.classList.add('open'); openStack.push(id); history.pushState({sheet: id}, '', location.href); document.body.style.overflow = 'hidden'; } }
function closeTop(){ var id = openStack.pop(); if(id) el(id).classList.remove('open'); if(!openStack.length) document.body.style.overflow = ''; }
window.addEventListener('popstate', closeTop);
document.querySelectorAll('[data-close]').forEach(function(b){ b.addEventListener('click', function(){ if(openStack.length) history.back(); }); });

function applyTheme(){ var t = localStorage.getItem(THEME_KEY); if(t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
el('themeBtn').addEventListener('click', function(){
	var dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme == 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
	localStorage.setItem(THEME_KEY, dark ? 'light' : 'dark'); applyTheme();
});

/* ===== 詳情 ===== */
function chips(c){
	var cl = c[COLORS] ? c[COLORS].split('') : [];
	if(!cl.length) return 'なし';
	return cl.map(function(k){ return '<i class="color-chip" style="background:' + COLOR_HEX[k] + '"></i>' + COLOR_NAME[k]; }).join(' ');
}
function formatText(t){
	t = t.replace(/[\(（][^\)）]*[\)）]/g, '');   // 括號內的規則說明不顯示
	return t.split('\n').filter(function(line){ return line.trim() != ''; }).map(function(line){
		var s = esc(line.trim());
		s = s.replace(/【[^】]*】/g, function(m0){
			if(m0.indexOf('【トリガー：') != 0) return '<b>' + m0 + '</b>';
			var cols = m0.slice(6, -1).split(/[,、，]/).map(function(k){
				k = k.trim();
				return COLOR_HEX[k] ? '<i class="color-chip" style="background:' + COLOR_HEX[k] + ';margin:0 2px 0 4px" title="' + COLOR_NAME[k] + '"></i>' + k : k;
			}).join(',');
			return '<b style="color:#c2185b">【トリガー：' + cols + '】</b>';
		});
		return s;
	}).join('<br>').replace(/<br>■/g, '<br><br>■');
}
function infoTable(c, art){
	var rows = [];
	function r(label, val){ if(val !== '' && val != null) rows.push('<tr><th>' + label + '</th><td>' + val + '</td></tr>'); }
	r('カード番号', esc(art[ID]));
	r('カード名', esc(c[NAME]));
	r('種類', esc(c[TYPE]));
	if(c[CLASS]) r('クラス', esc(splitBar(c[CLASS]).map(function(k){ return k + '（' + CLASS_RUBY[k] + '）'; }).join('／')));
	if(c[TYPE] != 'チャンネル') r('色', chips(c));
	r('Lv', esc(c[LEVEL]));
	r('パワー', esc(c[POWER]));
	if(c[TAGS]) r('タグ', esc(splitBar(c[TAGS]).join(' ')));
	r('関連', esc(c[LIMITED]));
	var notes = []; if(c[IRIS] == '1') notes.push('IO'); if(c[DECKLIMIT] == '1') notes.push('デッキに1枚まで');
	if(notes.length) rows.push('<tr class="ban"><th>制限</th><td>' + esc(notes.join(' / ')) + '</td></tr>');
	if(c[TEXT]) rows.push('<tr><td colspan="2">' + formatText(c[TEXT]) + '</td></tr>');
	if(c[FLAVOR]) rows.push('<tr><td colspan="2" style="color:#7a7385;font-size:13px">' + esc(c[FLAVOR]) + '</td></tr>');
	return '<table class="info">' + rows.join('') + '</table>';
}
function showDetail(idx){
	currentIdx = idx;
	var d = results[idx], arts = ARTS[d[CARDNO]];
	el('detailTitle').textContent = d[ID];
	var cm = localStorage.getItem(d[CARDNO] + CMT) || '';
	el('detailBody').innerHTML =
		'<div class="navrow"><button class="btn" id="prevCard"' + (idx <= 0 ? ' disabled' : '') + '>‹ 上一張</button>' +
		'<span class="note">' + (idx + 1) + ' / ' + results.length + '</span>' +
		'<button class="btn" id="nextCard"' + (idx >= results.length - 1 ? ' disabled' : '') + '>下一張 ›</button></div>' +
		'<img class="detail-img" id="detailImg" src="' + esc(full(d)) + '" alt="' + esc(d[ID]) + '">' +
		altArtBlock(arts) +
		infoTable(d, d) +
		'<div class="comment"><h3>註解（與 deckeditor 共用，可被關鍵字搜尋）</h3><textarea id="comment">' + esc(cm) + '</textarea>' +
		'<button class="btn" id="saveComment">更新</button></div>';
	el('detailBody').scrollTop = 0;
	wireAltArt(d, arts);
	el('prevCard').onclick = function(){ if(idx > 0) showDetail(idx - 1); };
	el('nextCard').onclick = function(){ if(idx < results.length - 1) showDetail(idx + 1); };
	el('saveComment').onclick = function(){
		var v = el('comment').value;
		if(v != '') localStorage.setItem(d[CARDNO] + CMT, v); else localStorage.removeItem(d[CARDNO] + CMT);
		this.textContent = '已儲存 ✓'; var b = this; setTimeout(function(){ b.textContent = '更新'; }, 1200);
	};
	openSheet('detailSheet');
}
function altArtBlock(arts){
	if(arts.length <= 1) return '';
	return '<div class="altart"><button class="btn" id="altArtBtn">🖼 看所有異圖（' + arts.length + ' 張）</button>' +
		'<div class="note" id="altArtNow" hidden></div>' +
		'<div class="altart-grid" id="altArtGrid" hidden>' + arts.map(function(a, k){
			return '<button class="altart-item' + (k == 0 ? ' on' : '') + '" data-k="' + k + '">' +
				'<img loading="lazy" src="' + esc(thumb(a)) + '" alt="" onerror="this.style.opacity=.3"><span>' + esc(a[ID]) + '</span></button>';
		}).join('') + '</div></div>';
}
function wireAltArt(d, arts){
	var btn = el('altArtBtn'); if(!btn) return;
	var grid = el('altArtGrid'), now = el('altArtNow'), n = arts.length;
	btn.onclick = function(){
		grid.hidden = !grid.hidden;
		btn.textContent = grid.hidden ? '🖼 看所有異圖（' + n + ' 張）' : '收起異圖';
	};
	grid.onclick = function(e){
		var it = e.target.closest('.altart-item'); if(!it) return;
		var a = arts[+it.dataset.k];
		grid.querySelectorAll('.altart-item').forEach(function(x){ x.classList.toggle('on', x === it); });
		el('detailImg').src = full(a);
		el('detailTitle').textContent = a[ID];
		el('detailBody').querySelectorAll('table.info tr').forEach(function(tr){
			var th = tr.querySelector('th'), td = tr.querySelector('td'); if(!th || !td) return;
			if(th.textContent == 'カード番号') td.textContent = a[ID];
		});
		now.hidden = +it.dataset.k == 0;
		now.textContent = '上方顯示：' + a[ID];
		el('detailBody').scrollTo({top: 0, behavior: 'smooth'});
	};
}

/* ===== 安裝 App / service worker ===== */
var deferredPrompt = null;
// 安裝 App：瀏覽器支援時直接跳出安裝視窗；不支援（iPhone Safari 等）或已被關過時，顯示手動安裝步驟
(function(){
  var btn = el('installBtn'); if(!btn) return;
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  if(standalone){ btn.hidden = true; return; }
  window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); deferredPrompt = e; });
  window.addEventListener('appinstalled', function(){ deferredPrompt = null; btn.hidden = true; });
  btn.addEventListener('click', function(){
    if(deferredPrompt){
      var p = deferredPrompt; deferredPrompt = null; p.prompt();
      if(p.userChoice) p.userChoice.then(function(r){ if(r && r.outcome == 'accepted') btn.hidden = true; });
      return;
    }
    showInstallHelp();
  });
  function showInstallHelp(){
    var ua = navigator.userAgent;
    var ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var android = /Android/.test(ua);
    var steps, note = '';
    if(ios){
      steps = ['用 Safari 開啟這一頁', '點下方工具列的「分享」按鈕（方框加向上箭頭）', '往下找到「加入主畫面」，再點「新增」'];
      note = 'iOS 16.4 以上的 Chrome／Edge 也可從分享選單加入主畫面。';
    } else if(android){
      steps = ['用 Chrome 開啟這一頁', '點右上角的「⋮」選單', '選「安裝應用程式」或「加到主畫面」，再點「安裝」'];
      note = '若選單裡沒有這個選項，可能已經安裝過了，請到手機主畫面或應用程式列表找。';
    } else {
      steps = ['用 Chrome 或 Edge 開啟這一頁', '點網址列右側的「安裝」圖示', '或從右上角選單選「投放、儲存及分享」→「安裝網頁應用程式」（Edge：「應用程式」→「安裝此網站為應用程式」）'];
      note = 'macOS Safari 可用選單「檔案」→「加入 Dock」。';
    }
    var box = el('installHelp');
    if(!box){
      box = document.createElement('div'); box.id = 'installHelp';
      box.addEventListener('click', function(e){ if(e.target === box || e.target.className == 'close') box.hidden = true; });
      document.body.appendChild(box);
    }
    box.innerHTML = '<div class="box" role="dialog" aria-label="安裝 App"><h3>安裝 App</h3><ol>' +
      steps.map(function(s){ return '<li>' + s + '</li>'; }).join('') + '</ol>' +
      (note ? '<p>' + note + '</p>' : '') + '<button class="close" type="button">知道了</button></div>';
    box.hidden = false;
  }
})();
if('serviceWorker' in navigator) window.addEventListener('load', function(){ navigator.serviceWorker.register('sw.js'); });
window.__proto = {state: state, compute: compute, run: run, parseQuery: parseQuery};
fromURL(); el('q').value = state.q; el('searchbox').classList.toggle('has', !!state.q);
applyTheme(); run();
})();

const $ = (s) => document.querySelector(s),
	$$ = (s) => [...document.querySelectorAll(s)];
const glyphs = {
	search: "M21 21l-5-5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
	x: "M6 6l12 12M6 18 18 6",
	back: "m14 5-7 7 7 7",
	next: "m10 5 7 7-7 7",
	star: "m12 2.5 3 6.1 6.8 1-4.9 4.8 1.1 6.8-6-3.2-6 3.2 1.1-6.8-4.9-4.8 6.8-1z",
	sliders:
		"M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0",
	sort: "M5 4v16m-3-3 3 3 3-3m3-12h11m-11 6h8m-8 6h4",
	cards: "M6 3h12v17H6zM5 7 1 9l4 10m14-12 4 2-4 10M12 8l2 3-2 3-2-3z",
	crown: "M4 17 2 6l6 5 4-8 4 8 6-5-2 11zM5 21h14",
	book: "M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15",
	euro: "M19 6a8 8 0 1 0 0 12M3 10h13M3 14h12",
	chart: "M4 3v18h17M9 16v-6m5 6V4m5 12V8",
	out: "M8 16 21 3m-9 0h9v9m-3 3v6H3V6h6",
	flip: "M3 11a9 9 0 0 1 16-5l2 2m0-5v5h-5m5 5a9 9 0 0 1-16 5l-2-2m0 5v-5h5",
};
const svg = (n) =>
	`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[n]}"/></svg>`;
for (const i of $$("i[data-icon]")) i.innerHTML = svg(i.dataset.icon);
const esc = (v) =>
	String(v ?? "")
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
const href = (v) => (/^https:\/\//.test(v) ? esc(v) : "");
const plain = (v) =>
	String(v ?? "")
		.normalize("NFD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/['’.,-]/g, "")
		.trim();
const amount = new Intl.NumberFormat("es-ES", {
	style: "currency",
	currency: "EUR",
});
const cash = (n) => (Number.isFinite(n) ? amount.format(n) : "–");
const grade = (n) =>
	Number.isFinite(n) ? n.toFixed(1).replace(".", ",") : "–";
const rank = (n) =>
	n >= 9 ? "topscore" : n >= 8 ? "high" : n >= 5 ? "base" : "";
const colors = {
	W: "Blanco",
	U: "Azul",
	B: "Negro",
	R: "Rojo",
	G: "Verde",
	C: "Incoloro",
	M: "Multicolor",
};
const slots = {
	...colors,
	rare: "Rara o mítica",
	whiteBorder: "Borde blanco",
	alchemy: "Alchemy · bellota",
	future: "Future Sight",
	playtest: "Playtest",

	wildcard: "Multicolor, artefacto o tierra",
};
const rarity = {
	common: "Común",
	uncommon: "Infrecuente",
	rare: "Rara",
	mythic: "Mítica",
	special: "Especial",
	bonus: "Extra",
};
const types = {
	Creature: "Criatura",
	Artifact: "Artefacto",
	Instant: "Instantáneo",
	Sorcery: "Conjuro",
	Enchantment: "Encantamiento",
	Land: "Tierra",
	Planeswalker: "Planeswalker",
	Battle: "Batalla",
	Equipment: "Equipo",
	Legendary: "Legendaria",
	Aura: "Aura",
};
const query = $("#query"),
	list = $("#list"),
	preview = $("#preview"),
	form = $("#choices"),
	sort = $("#sort"),
	detail = $("#detail"),
	mobile = matchMedia("(max-width:900px)");
const selected = new Set();
let saved = new Set();
try {
	saved = new Set(JSON.parse(localStorage.getItem("mb2-saved") || "[]"));
} catch {
	/* almacenamiento bloqueado */
}
let cards = [],
	rows = [],
	byId = new Map(),
	prices = {},
	ratings = {},
	filters = {},
	active = null,
	mode = "all",
	page = 0,
	automatic = true,
	hasScores = false,
	hasPrices = false,
	priceDate = "",
	timer,
	face = 0;
const score = (c) => ratings[c.id] ?? {};
const market = (c) => prices[c.id] ?? {};
const moneyMode = () => !hasScores || mode === "prices";
function quote(c, key = sort.value) {
	const p = market(c);
	if (filters.finish === "foil" && key !== "normal")
		return { value: key === "low" ? p.foilLow : p.foil, source: "F" };
	if (key === "normal") return { value: p.trend, source: "" };
	if (key === "low")
		return { value: p.low ?? p.foilLow, source: p.low == null ? "F" : "" };
	if (key === "foil" || (c.finishes?.length === 1 && c.finishes[0] === "foil"))
		return { value: p.foil, source: "F" };
	if (p.trend != null) return { value: p.trend, source: "" };
	if (p.foil != null) return { value: p.foil, source: "F" };
	return { value: null, source: "" };
}
const priceHTML = (c) => {
	const { value, source } = quote(c);
	return `<span class="eur">${value != null && source ? "<small>F </small>" : ""}${cash(value)}</span>`;
};
const pip = (k) => `<span class="pip ${k}" title="${colors[k]}">${k}</span>`;
const ids = (c) =>
	`<span class="idset">${(c.colors.length ? Object.keys(colors).filter((x) => c.colors.includes(x)) : ["C"]).map(pip).join("")}</span>`;
$("#colors").innerHTML = Object.entries(colors)
	.map(
		([k, title]) =>
			`<button type="button" data-color="${k}" aria-label="${title}" aria-pressed="false" title="${title}">${pip(k)}</button>`,
	)
	.join("");
function addOptions(key, entries) {
	const field = form.elements[key],
		old = field.value;
	field.length = 1;
	for (const [k, v] of entries) field.add(new Option(v, k));
	field.value = old;
}
function unique(items) {
	return [...new Set(items)]
		.sort((a, b) => a.localeCompare(b, "es"))
		.map((v) => [v, v]);
}
addOptions("type", Object.entries({ ...types, Conspiracy: "Conspiración" }));
addOptions(
	"mv",
	Array.from({ length: 9 }, (_, i) => [i, i === 8 ? "8 o más" : i]),
);
function filterSetup() {
	addOptions(
		"rarity",
		unique(cards.map((c) => c.rarity)).map(([k]) => [k, rarity[k] || k]),
	);
	addOptions(
		"edition",
		unique(cards.map((c) => c.set)).map(([k]) => [
			k,
			k === "mb2" ? "MB2" : "The List (PLST)",
		]),
	);

	addOptions(
		"role",
		unique(Object.values(ratings).flatMap((r) => r.roles || [])),
	);
	addOptions(
		"archetype",
		unique(Object.values(ratings).flatMap((r) => r.archetypes || [])),
	);
	addOptions(
		"slot",
		unique(cards.flatMap((c) => c.slots)).map(([k]) => [k, slots[k] || k]),
	);
	for (const k of ["role", "archetype", "grade"])
		form.elements[k].disabled = !hasScores;
	form.elements.min.disabled = !hasPrices;
	for (const opt of sort.options) {
		if (["price", "foil", "low", "normal"].includes(opt.value))
			opt.disabled = !hasPrices;
		if (["score", "early", "floor", "ceiling"].includes(opt.value))
			opt.disabled = !hasScores;
	}
	if (automatic)
		sort.value = !moneyMode() ? "score" : hasPrices ? "price" : "alpha";
}
function colorMatch(c) {
	if (!selected.size) return true;
	const id = c.colors;
	const check = (k) =>
		k === "C" ? id.length === 0 : k === "M" ? id.length > 1 : id.includes(k);
	const sel = [...selected],
		specific = sel.filter((k) => k !== "C" && k !== "M");
	if (filters.match === "all") return sel.every(check);
	if (filters.match === "legal")
		return (
			id.every((k) => selected.has(k)) || (selected.has("M") && id.length > 1)
		);
	if (filters.match === "exact")
		return (
			sel.every(check) &&
			(specific.length ? id.length === specific.length : true)
		);
	return sel.some(check);
}
function fits(c) {
	const f = filters,
		s = score(c);
	return (
		(mode !== "legends" || c.type_line.includes("Legendary")) &&
		(mode !== "saved" || saved.has(c.id)) &&
		colorMatch(c) &&
		(!f.slot || c.slots.includes(f.slot)) &&
		(!f.type || c.type_line.includes(f.type)) &&
		(!f.role || s.roles?.includes(f.role)) &&
		(!f.archetype || s.archetypes?.includes(f.archetype)) &&
		(!f.finish || c.finishes.includes(f.finish)) &&
		(!f.rarity || c.rarity === f.rarity) &&
		(!f.edition || c.set === f.edition) &&
		(!f.mv || Math.min(c.cmc, 8) === Number(f.mv)) &&
		(!f.grade || s.score >= Number(f.grade)) &&
		(!f.min || (quote(c).value ?? -1) >= Number(f.min))
	);
}
function metric(c) {
	const key = sort.value;
	if (key === "alpha") return 0;
	if (key === "p_pack") return c.p_pack ?? -1;
	if (key === "cmc") return -c.cmc;
	if (key === "normal") return market(c).trend ?? -1;
	if (key === "low") return quote(c).value ?? -1;
	if (key === "price" || key === "foil") return quote(c).value ?? -1;
	return score(c)[key] ?? -1;
}
function matches(c, term, parts) {
	if (!term || c.searchName === term) return 4;
	if (term.startsWith("#")) return c.number === term.slice(1) ? 4 : 0;
	if (c.searchName.startsWith(term)) return 3;
	if (parts.every((w) => c.searchName.includes(w))) return 2;
	return parts.every((w) => c.searchAll.includes(w)) ? 1 : 0;
}
function render(fromUser = true) {
	$("#moneyDate").hidden = !moneyMode() || !hasPrices;
	$("#moneyDate").textContent =
		`Cardmarket · ${priceDate} · Tendencias en euros. El mínimo general puede incluir foil. F indica un precio foil.`;
	const term = plain(query.value),
		parts = term.split(/\s+/);
	$("#clear").hidden = !query.value;
	$("#savedCount").textContent = saved.size || "";
	for (const b of $$("[data-mode]"))
		b.setAttribute("aria-pressed", mode === b.dataset.mode);
	for (const b of $$("[data-color]"))
		b.setAttribute("aria-pressed", selected.has(b.dataset.color));
	const keys = Object.keys(filters).filter(
		(k) => filters[k] && !(k === "match" && filters[k] === "any"),
	);
	$("#filterCount").textContent = keys.length || "";
	$("#chips").hidden = !keys.length;
	$("#chips").innerHTML = keys
		.map((k) => {
			const field = form.elements[k];
			const label =
				field.type === "checkbox"
					? field.parentNode.textContent
					: (["grade", "mv"].includes(k)
							? k === "grade"
								? "Nota "
								: "Maná "
							: "") + field.selectedOptions[0].text;
			return `<button type="button" data-remove="${esc(k)}">${esc(label)}${svg("x")}</button>`;
		})
		.join("");
	$("#reset").hidden = !(term || selected.size || keys.length);
	rows = cards.filter((c) => {
		if (!fits(c)) return false;
		c.relevance = matches(c, term, parts);
		c.metric = metric(c);
		return c.relevance > 0;
	});
	rows.sort(
		(a, b) =>
			b.relevance - a.relevance ||
			b.metric - a.metric ||
			a.searchName.localeCompare(b.searchName),
	);
	$("#count").textContent =
		`${rows.length.toLocaleString("es-ES")} ${rows.length === 1 ? "carta" : "cartas"}`;
	const heads = $$("[data-sort]");
	const specs = !moneyMode()
		? [
				["score", "Draft"],
				sort.value === "floor"
					? ["floor", "Suelo"]
					: sort.value === "ceiling"
						? ["ceiling", "Techo"]
						: ["early", "Pick"],
				sort.value === "foil"
					? ["foil", "Foil"]
					: sort.value === "low"
						? ["low", "Mínimo"]
						: sort.value === "normal"
							? ["normal", "Normal"]
							: ["price", "Precio"],
			]
		: [
				["normal", "Normal"],
				["foil", "Foil"],
				["low", "Mínimo"],
			];
	for (const [i, b] of heads.entries()) {
		const [key, title] = specs[i];
		b.dataset.sort = key;
		b.textContent = title;
		b.setAttribute("aria-pressed", key === sort.value);
		b.disabled = !hasPrices && ["price", "foil", "low", "normal"].includes(key);
	}
	$("#heads").classList.toggle("money", moneyMode());
	$("#zero").hidden = rows.length > 0;
	$("#zero p").textContent =
		mode === "saved" && !saved.size
			? "Marca una estrella para guardar una carta en este dispositivo."
			: "Ninguna carta coincide con estos filtros.";
	if (fromUser || !rows.includes(active)) active = rows[0];
	list.replaceChildren();
	page = 0;
	more();
	showCard(active);
	if (fromUser && $(".tools").getBoundingClientRect().top <= 1)
		window.scrollTo(0, Math.max(0, $(".library").offsetTop - 8));
}
function saveBtn(c) {
	return `<button type="button" class="icon save" data-save="${esc(c.id)}" aria-pressed="${saved.has(c.id)}" aria-label="Guardar ${esc(c.name)}">${svg("star")}</button>`;
}
function row(c) {
	const s = score(c),
		p = market(c),
		value = ["floor", "ceiling"].includes(sort.value) ? s[sort.value] : s.early;
	const pic = c.image_uris?.art_crop || c.image_uris?.art;
	return `<div class="row${c === active ? " active" : ""}"><button type="button" class="rowmain${moneyMode() ? " money" : ""}" data-id="${esc(c.id)}">
 <span class="about"><span class="thumb">${pic ? `<img loading="lazy" decoding="async" alt="" src="${href(pic)}">` : ""}</span><span class="name"><strong>${esc(c.name)}</strong>
 <span class="sub">${ids(c)}${c.type_line.includes("Legendary") ? svg("crown") : ""}<span>${esc(sort.value === "p_pack" ? percent(c.p_pack) : sort.value === "cmc" ? `MV ${c.cmc}` : s.roles?.[0] || c.type_line.split(" — ")[0].replace("Legendary ", ""))}</span></span></span></span>
 ${
		!moneyMode()
			? `<span class="mark ${rank(s.score)}">${grade(s.score)}</span><span class="mark ${rank(value)}">${grade(value)}</span>${priceHTML(c)}`
			: `<span class="eur">${cash(p.trend)}</span><span class="eur">${cash(p.foil)}</span><span class="eur">${quote(c, "low").value != null && quote(c, "low").source ? "<small>F </small>" : ""}${cash(quote(c, "low").value)}</span>`
 }
 </button>${saveBtn(c)}</div>`;
}
function more() {
	list.insertAdjacentHTML(
		"beforeend",
		rows
			.slice(page, page + 40)
			.map(row)
			.join(""),
	);
	page += 40;
	$("#morebox").hidden = page >= rows.length;
}
function pair(label, value) {
	return `<div class="duo"><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
}
function paragraph(label, value) {
	return value?.length
		? `<p><b>${label}</b> ${esc(Array.isArray(value) ? value.join(" · ") : value)}</p>`
		: "";
}
function external(url, label) {
	return href(url)
		? `<a href="${href(url)}" target="_blank" rel="noopener noreferrer">${label}${svg("out")}</a>`
		: "";
}
function stat(label, value) {
	return `<div>${label}<strong class="mark ${rank(value)}">${grade(value)}</strong></div>`;
}
function percent(x) {
	if (x === 0) return "0 %";
	if (x < 0.00001) return "<0,001 %";
	return `${(x * 100).toLocaleString("es-ES", { maximumFractionDigits: x < 0.001 ? 3 : 2 })} %`;
}
function accessView(c, s) {
	const prob = s.p_pack ?? c.p_pack;
	if (!Number.isFinite(prob)) return "";
	const chance = (k, x) => (Number.isFinite(x) ? pair(k, percent(x)) : "");
	return `<details class="prob"><summary>Probabilidad en el draft</summary>
    ${chance("En un sobre", prob)}${chance("En mis tres sobres", s.p_open ?? 1 - (1 - prob) ** 3)}${chance("En la mesa de ocho", s.p_table ?? 1 - (1 - prob) ** 24)}
    <p>Al menos una copia de esta impresión según el modelo de sobres independientes. La distribución real puede variar.</p>
    ${
			Object.entries(c.p_finish || {}).length > 1
				? Object.entries(c.p_finish)
						.map(([k, v]) =>
							chance(
								k === "foil" ? "Foil en un sobre" : "Normal en un sobre",
								v,
							),
						)
						.join("")
				: ""
		}
    ${s.p_seen != null ? "<p><b>Asiento flexible en drafts simulados</b></p>" : ""}
    ${chance("Me llega en un pase o vuelta", s.p_arrived)}${chance("La veo desde el sexto pick", s.p_late)}${chance("Puedo elegirla", s.p_seen)}${chance("La elijo", s.p_picked)}
    ${chance("Puedo elegirla si sale en la mesa", s.p_access_if_table)}${chance("La elijo cuando la veo", s.p_pick_if_seen)}
    ${
			s.p_seen != null
				? `<p>El asiento pudo elegirla en ${esc(s.samples_seen)} de 16.384 drafts simulados. Poder elegirla incluye abrirla o recibirla. El sexto pick se cuenta desde el inicio de cada ronda. Las elecciones incluyen la última carta obligatoria.</p>
    <p>Los sucesos pueden coincidir. El muestreo puede dar una frecuencia algo mayor que la probabilidad teórica de la mesa. Un cero observado no implica que sea imposible.</p>`
				: ""
		}
    </details>`;
}
function synergy(names) {
	return (names || [])
		.map((name) => {
			const target = cards.find((x) => x.name === name);
			return target
				? `<button type="button" data-related="${esc(target.id)}">${esc(name)}</button>`
				: `<span>${esc(name)}</span>`;
		})
		.join(" ");
}
function oracle(c) {
	if (!c.card_faces?.length)
		return `<p class="oracle">${esc(c.oracle_text || "Sin texto de reglas.")}</p>`;
	return c.card_faces
		.map(
			(f) =>
				`<p class="oracle"><b>${esc(f.name)} ${esc(f.mana_cost)}</b><br>${esc(f.type_line)} ${f.power != null ? esc(`${f.power}/${f.toughness}`) : f.loyalty != null ? `Lealtad ${esc(f.loyalty)}` : ""}<br>${esc(f.oracle_text)}</p>`,
		)
		.join("");
}
function showCard(c) {
	active = c;
	face = 0;
	preview.hidden = !c || (mobile.matches && !detail.open);
	if (preview.hidden) {
		preview.replaceChildren();
		return;
	}
	const s = score(c),
		p = market(c),
		pic = c.image_uris?.normal,
		faces = c.card_faces?.filter((f) => f.image_uris?.normal) || [];
	const idx = rows.indexOf(c);
	$("#prev").disabled = idx <= 0;
	$("#next").disabled = idx < 0 || idx === rows.length - 1;
	preview.innerHTML = `<div class="hero">
 ${pic ? `<button class="cardpic" type="button" aria-label="Ampliar carta"><img src="${href(pic)}" alt="${esc(c.name)}"></button>` : ""}
 ${faces.length > 1 ? `<button class="icon flip" type="button" aria-label="Girar carta">${svg("flip")}</button>` : ""}
 </div>
 <div class="titlebar"><h2>${esc(c.name)}</h2>${saveBtn(c)}</div>
 <p class="meta">${esc(c.type_line)} ${esc(c.mana_cost)} ${c.power != null ? esc(`${c.power}/${c.toughness}`) : ""}</p>
 <div class="grades">
 ${s.score != null ? stat("Draft", s.score) + stat("Primer pick", s.early) : ""}
 ${hasPrices ? `<div>${sort.value === "low" ? "Mínimo" : "Tendencia"}${quote(c).source ? " foil" : ""}<strong class="cash">${cash(quote(c).value)}</strong></div>` : ""}
 </div>
 <div class="tags"><span class="gold">${esc(c.slots.map((k) => slots[k] || k).join(", "))}</span><span class="foil">${c.finishes.map((f) => (f === "foil" ? "Foil" : "Normal")).join(" / ")}</span>${(s.roles || []).map((r) => `<span>${esc(r)}</span>`).join("")}</div>
 ${s.why ? `<p class="why">${esc(s.why)}</p>` : ""}
 ${
		s.score != null
			? `<details open><summary>Cuándo elegirla</summary>
 ${pair("Suelo y techo", `${grade(s.floor)} a ${grade(s.ceiling)}`)}${pair("Tier y confianza", `${s.tier} · ${s.confidence}`)}
 ${paragraph("A favor", s.pro)}${paragraph("En contra", s.con)}${paragraph("Sube si", s.pivot)}${paragraph("Independencia", s.independence)}
 </details><details><summary>Sinergias y arquetipos</summary>${paragraph("Arquetipos", s.archetypes)}${paragraph("Facilita", s.enablers)}${paragraph("Aprovecha", s.payoffs)}${s.synergies?.length ? "<p>Ejemplos por función. Comprueba los colores y las condiciones antes de combinarlas.</p>" : ""}<div class="syn">${synergy(s.synergies)}</div></details>`
			: ""
 }
 ${accessView(c, s)}
 <div class="links">${external(p.url, "Cardmarket")}${external(c.scryfall_uri, "Scryfall")}</div>
 <details open><summary>Cardmarket · ${esc(priceDate || "Sin datos")}</summary>
 ${pair("Tendencia normal", cash(p.trend))}${pair("Tendencia foil", cash(p.foil))}${pair("Media 7 días", cash(p.avg7))}${pair("Media foil 7 días", cash(p.foilAvg7))}${pair("Mínimo listado", cash(p.low))}${pair("Mínimo foil", cash(p.foilLow))}
 <p>El mínimo general puede incluir foil. ${p.cardmarket_id ? `Producto #${esc(p.cardmarket_id)}.` : "Sin producto confirmado."} ${c.set === "plst" ? "Comprueba el marco y el sello de la reimpresión." : ""}</p></details>
 <details open><summary>Texto y edición</summary>
 ${paragraph("Identidad de color", c.color_identity.map((k) => colors[k]).join(", ") || "Incolora")}${paragraph(
		"Slot",
		c.slots.map((k) => slots[k] || k),
 )}
 ${oracle(c)}
 ${pair("Valor de maná", c.cmc)}${c.loyalty != null ? pair("Lealtad inicial", c.loyalty) : ""}
 <p>${esc(c.set.toUpperCase())} #${esc(c.collector_number)} · ${esc(rarity[c.rarity] || c.rarity)}${c.artist ? ` · ${esc(c.artist)}` : ""}</p></details>`;
	if (pic)
		$(".cardpic").onclick = () => {
			$("#zoom button").innerHTML = $(".cardpic").innerHTML;
			$("#zoom").showModal();
		};
	if (faces.length > 1)
		$(".flip").onclick = () => {
			face = (face + 1) % faces.length;
			$(".cardpic img").src = faces[face].image_uris.normal;
		};

	$("#rail").scrollTop = detail.scrollTop = 0;
}
function openCard(c) {
	if (!c) return;
	if (mobile.matches && !detail.open) {
		$("#mount").append(preview);
		detail.showModal();
	}
	for (const el of $$(".row.active")) el.classList.remove("active");
	const n = rows.indexOf(c);
	if (n >= page) more();
	list.children[n]?.classList.add("active");
	showCard(c);
}
function changeMode(value) {
	mode = value;
	automatic = true;
	sort.value = moneyMode() ? (hasPrices ? "price" : "alpha") : "score";
	render();
}
function reset() {
	form.reset();
	query.value = "";
	selected.clear();
	filters = {};
	render();
}
function loadForm() {
	form.reset();
	for (const [k, v] of Object.entries(filters)) {
		if (form.elements[k].type === "checkbox") form.elements[k].checked = true;
		else form.elements[k].value = v;
	}
}
document.addEventListener("click", (e) => {
	const button = e.target.closest("button");
	if (!button) {
		if (
			e.target instanceof HTMLDialogElement &&
			e.target === document.elementFromPoint(e.clientX, e.clientY)
		) {
			const b = e.target.getBoundingClientRect();
			if (
				e.clientX < b.left ||
				e.clientX > b.right ||
				e.clientY < b.top ||
				e.clientY > b.bottom
			)
				e.target.close();
		}
		return;
	}
	const d = button.dataset;
	if (d.open) {
		if (d.open === "advanced") loadForm();
		document.getElementById(d.open).showModal();
	}
	if ("close" in d) button.closest("dialog").close();
	if (d.color) {
		if (selected.has(d.color)) selected.delete(d.color);
		else selected.add(d.color);
		render();
	}
	if (d.mode) changeMode(d.mode);
	if (d.related) {
		const target = byId.get(d.related);
		if (target) {
			mode = "all";
			filters = {};
			form.reset();
			selected.clear();
			query.value = target.name;
			render();
			openCard(target);
		}
	}
	if (d.id) openCard(byId.get(d.id));
	if (d.sort) {
		sort.value = d.sort;
		automatic = false;
		render();
	}
	if (d.remove) {
		delete filters[d.remove];
		loadForm();
		render();
	}
	if (d.save) {
		if (saved.has(d.save)) saved.delete(d.save);
		else saved.add(d.save);
		try {
			localStorage.setItem("mb2-saved", JSON.stringify([...saved]));
		} catch {
			$("#status").hidden = false;
			$("#status").textContent =
				"El navegador solo permite guardar cartas durante esta sesión.";
		}
		for (const b of $$("[data-save]"))
			if (b.dataset.save === d.save)
				b.setAttribute("aria-pressed", saved.has(d.save));
		$("#savedCount").textContent = saved.size || "";
		if (mode === "saved" && !detail.open) render(false);
	}
});
form.onsubmit = (e) => {
	e.preventDefault();
	filters = Object.fromEntries(new FormData(form));
	$("#advanced").close();
	render();
};
$("#advanced").onclose = loadForm;
$("#prev").onclick = () => openCard(rows[rows.indexOf(active) - 1]);
$("#next").onclick = () => openCard(rows[rows.indexOf(active) + 1]);
detail.onclose = () => {
	$("#rail").append(preview);
	if (mode === "saved") render(false);
	else showCard(active);
};
mobile.onchange = () => {
	if (detail.open) detail.close();
	else showCard(active);
};
$("#clear").onclick = () => {
	query.value = "";
	query.focus();
	render();
};
$("#restart").onclick = () => {
	mode = "all";
	reset();
};
$("#reset").onclick = reset;
$("#more").onclick = more;
sort.onchange = () => {
	automatic = false;
	if (
		mode === "prices" &&
		["score", "early", "floor", "ceiling"].includes(sort.value)
	)
		mode = "all";
	render();
};
query.oninput = () => {
	clearTimeout(timer);
	timer = setTimeout(() => render(), 75);
};
query.onkeydown = (e) => {
	if (e.key === "Enter") {
		e.preventDefault();
		clearTimeout(timer);
		render();
		query.blur();
		openCard(rows[0]);
	} else if (e.key === "Escape") $("#clear").click();
};
document.addEventListener("keydown", (e) => {
	if (
		e.key === "/" &&
		!e.metaKey &&
		!e.ctrlKey &&
		!$("dialog[open]") &&
		e.target !== query
	) {
		e.preventDefault();
		query.focus();
		query.select();
	}
});
document.addEventListener(
	"error",
	(e) => {
		if (e.target.tagName === "IMG") {
			e.target.hidden = true;
			if (e.target.closest(".cardpic")) {
				e.target.closest(".hero").hidden = true;
			}
		}
	},
	true,
);
async function json(url, retry = true) {
	try {
		const r = await fetch(url, {
			cache: url.includes("?v=") ? "force-cache" : "no-cache",
		});
		if (!r.ok) throw Error(r.status);
		return await r.json();
	} catch (error) {
		if (!retry) throw error;
		return json(url, false);
	}
}
async function start() {
	const release = await json(
		`release.json?t=${Math.floor(Date.now() / 60000)}`,
	).catch(() => null);
	const data = (name) =>
		!release || release[name]
			? json(name + (release ? `?v=${release[name]}` : "")).catch(() => null)
			: Promise.resolve(null);
	const priceLoad = data("data/prices.json"),
		ratingLoad = data("data/ratings.json");
	for (const a of $$("a[hidden]")) {
		const path = a.getAttribute("href");
		const version = release?.[path.replace(/\/$/, "/index.html")];
		if (!version) continue;
		if (a.hasAttribute("download")) a.href = `${path}?v=${version}`;
		a.hidden = false;
	}
	try {
		cards = await data("data/cards.json");
		const params = new URLSearchParams(location.search);
		query.value = params.get("q") || "";
		for (const c of cards) {
			c.oracle_text ??=
				c.card_faces?.map((f) => f.oracle_text).join(" // ") || "";
			if (c.id === params.get("id")) query.value = c.name;
			c.searchName = plain(c.name);
			c.number = plain(c.collector_number);
			c.searchAll = plain(
				[
					c.name,
					c.official_name,
					c.set,
					c.official_set,
					c.slots.map((k) => slots[k] || k).join(" "),
					c.finishes.includes("foil") ? "foil" : "",
					Object.keys(types)
						.filter((k) => c.type_line.includes(k))
						.map((k) => types[k])
						.join(" "),
					c.type_line,
					c.oracle_text,
					c.mana_cost,
					c.number,
				].join(" "),
			);
		}
		byId = new Map(cards.map((c) => [c.id, c]));
	} catch {
		$("#count").textContent = "Sin catálogo";
		$("#status").hidden = false;
		$("#status").textContent =
			"No se han podido leer las cartas. Revisa la conexión y recarga la página.";
		return;
	}
	function update() {
		hasScores = Object.keys(ratings).length > 0;
		hasPrices = Object.keys(prices).length > 0;
		filterSetup();
		const nScore = cards.filter((c) => Number.isFinite(score(c).score)).length;
		const nPrice = cards.filter(
			(c) => market(c).trend != null || market(c).foil != null,
		).length;
		const nFinishes = cards.reduce((sum, c) => sum + c.finishes.length, 0);
		const nTrend = cards.reduce(
			(sum, c) =>
				sum + Number(market(c).trend != null) + Number(market(c).foil != null),
			0,
		);
		$("#status").textContent = [
			nScore < cards.length
				? nScore
					? `Notas disponibles para ${nScore} de ${cards.length} cartas.`
					: "Notas de draft en preparación."
				: "",
			!hasPrices
				? "Precios sin cargar."
				: nPrice < cards.length
					? `${nPrice} de ${cards.length} con tendencia.`
					: "",
		].join(" ");
		$("#status").hidden = !$("#status").textContent.trim();
		$("[data-mode=prices]").hidden = !hasScores || !hasPrices;
		$("#coverage").innerHTML =
			`<p>${cards.length} impresiones · ${new Set(cards.map((c) => c.name)).size} nombres · ${nScore} valoraciones de draft.</p><p>${nPrice} con tendencia. Cardmarket cubre ${nTrend} de ${nFinishes} acabados. Se usa el producto comercial de MB2 asociado a cada impresión.</p><p>${esc(priceDate)} ${external("https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_1.json", "Guía de precios")} · ${external("https://scryfall.com/", "Scryfall")}</p>`;
		render(!detail.open && automatic);
	}
	priceLoad.then((data) => {
		if (!data) {
			update();
			return;
		}
		prices = data.prices;
		priceDate = new Date(data.date).toLocaleDateString("es-ES", {
			timeZone: "Europe/Madrid",
			dateStyle: "medium",
		});
		update();
	});
	ratingLoad.then((data) => {
		if (!data) return;
		ratings = data;
		for (const c of cards)
			c.searchAll += ` ${plain([...(score(c).roles || []), ...(score(c).archetypes || [])].join(" "))}`;
		update();
	});
}
start();

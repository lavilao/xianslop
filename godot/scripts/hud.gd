class_name GameHud
extends CanvasLayer
## Minimal, Journey-like HUD: title screen, realm bender, cultivation rank,
## qi bar, relic toast, journal, pause and ascension overlays.

signal start_requested
signal resume_requested
signal title_requested
signal restart_requested
signal music_slider_changed(value: float)
signal sfx_slider_changed(value: float)

const IVORY := Color("#f4ead6")
const GOLD := Color("#e9c47c")
const SOFT := Color("#c9bda6")

var font_title: FontFile
var font_cn: FontFile
var font_body: FontFile

var title_root: Control
var title_prompt: Label
var hud_root: Control
var pause_root: Control
var end_root: Control
var journal_root: Control
var journal_text: Label

var lbl_realm: Label
var lbl_realm_cn: Label
var lbl_rank: Label
var lbl_relics: Label
var lbl_progress: Label
var qi_bar: ProgressBar
var lbl_hint: Label
var lbl_sound: Label
var banner_box: VBoxContainer
var lbl_banner_name: Label
var lbl_banner_cn: Label
var lbl_banner_sub: Label
var lbl_banner_rank: Label
var toast_panel: PanelContainer
var lbl_toast_title: Label
var lbl_toast_body: Label
var lbl_breakthrough: Label
var lbl_end: Label
var lbl_end_stats: Label
var dialogue_root: Control
var lbl_dlg_name: Label
var lbl_dlg_role: Label
var lbl_dlg_line: Label
var lbl_dlg_prompt: Label
var lbl_dlg_cn: Label
var music_slider: HSlider
var sfx_slider: HSlider
var _syncing_sliders := false
var _dialogue_open := false
var _dlg_portrait_panel: PanelContainer

var _breakthrough_timer := 0.0
var _hint_timer := 0.0
var _journal_open := false


func _ready() -> void:
	layer = 10
	font_title = load("res://assets/fonts/Cinzel.ttf")
	font_cn = load("res://assets/fonts/MaShanZheng-Regular.ttf")
	font_body = ThemeDB.fallback_font
	_build_title()
	_build_hud()
	_build_banner_and_toast()
	_build_pause()
	_build_end()
	_build_journal()
	_build_dialogue()


func _label(text: String, font: Font, size: int, color: Color, align := HORIZONTAL_ALIGNMENT_LEFT) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", font)
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", color)
	l.horizontal_alignment = align
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	l.add_theme_color_override("font_shadow_color", Color(0.0, 0.02, 0.06, 0.55))
	l.add_theme_constant_override("shadow_offset_x", 2)
	l.add_theme_constant_override("shadow_offset_y", 2)
	return l


func _panel_style(alpha := 0.58, radius := 8) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.035, 0.045, 0.08, alpha)
	sb.border_color = Color(0.91, 0.77, 0.49, 0.35)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = 22
	sb.content_margin_right = 22
	sb.content_margin_top = 16
	sb.content_margin_bottom = 16
	return sb


func _button(text: String, size := 22) -> Button:
	var b := Button.new()
	b.text = text
	b.add_theme_font_override("font", font_title)
	b.add_theme_font_size_override("font_size", size)
	b.add_theme_color_override("font_color", IVORY)
	b.add_theme_color_override("font_hover_color", GOLD)
	b.add_theme_stylebox_override("normal", _panel_style(0.5, 6))
	b.add_theme_stylebox_override("hover", _panel_style(0.78, 6))
	b.add_theme_stylebox_override("pressed", _panel_style(0.9, 6))
	return b


func _build_title() -> void:
	title_root = Control.new()
	title_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	title_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(title_root)
	var shade := ColorRect.new()
	shade.color = Color(0.02, 0.03, 0.06, 0.4)
	shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	title_root.add_child(shade)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	title_root.add_child(center)
	var vb := VBoxContainer.new()
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	vb.add_theme_constant_override("separation", 10)
	center.add_child(vb)

	var cn_title := _label("灵溪 五界朝圣", font_cn, 64, GOLD, HORIZONTAL_ALIGNMENT_CENTER)
	vb.add_child(cn_title)
	vb.add_child(_label("S O U L S T R E A M", font_title, 76, IVORY, HORIZONTAL_ALIGNMENT_CENTER))
	var line := ColorRect.new()
	line.color = Color(0.91, 0.78, 0.5, 0.65)
	line.custom_minimum_size = Vector2(420, 2)
	line.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	vb.add_child(line)
	vb.add_child(_label("FIVE REALMS  ·  ONE PILGRIM  ·  A WORLD OLDER THAN MEMORY", font_title, 17, SOFT, HORIZONTAL_ALIGNMENT_CENTER))
	var spacer := Control.new()
	spacer.custom_minimum_size = Vector2(0, 26)
	vb.add_child(spacer)
	var prompt := _label("Click or press Enter to begin the pilgrimage", font_title, 26, IVORY, HORIZONTAL_ALIGNMENT_CENTER)
	vb.add_child(prompt)
	prompt.name = "Prompt"
	title_prompt = prompt
	var spacer2 := Control.new()
	spacer2.custom_minimum_size = Vector2(0, 18)
	vb.add_child(spacer2)
	vb.add_child(_label("WASD walk   ·   Mouse look   ·   Space leap, hold to glide   ·   Shift Wind Step\nE Spirit Pulse   ·   J Chronicle   ·   M sound on/off   ·   Esc pause", font_body, 16, SOFT, HORIZONTAL_ALIGNMENT_CENTER))
	vb.add_child(_label("A Godot 4 pilgrimage. Architecture and wildlife models: CC0 (see CREDITS.md).", font_body, 13, Color(0.75, 0.7, 0.62, 0.8), HORIZONTAL_ALIGNMENT_CENTER))


func _build_hud() -> void:
	hud_root = Control.new()
	hud_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud_root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(hud_root)
	var margin := MarginContainer.new()
	margin.set_anchors_preset(Control.PRESET_FULL_RECT)
	margin.add_theme_constant_override("margin_left", 30)
	margin.add_theme_constant_override("margin_right", 30)
	margin.add_theme_constant_override("margin_top", 24)
	margin.add_theme_constant_override("margin_bottom", 22)
	margin.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_root.add_child(margin)
	var vb := VBoxContainer.new()
	vb.mouse_filter = Control.MOUSE_FILTER_IGNORE
	margin.add_child(vb)

	var top := HBoxContainer.new()
	top.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vb.add_child(top)
	var left := VBoxContainer.new()
	left.add_theme_constant_override("separation", 0)
	top.add_child(left)
	lbl_realm = _label("Mortal Valley", font_title, 30, IVORY)
	left.add_child(lbl_realm)
	lbl_realm_cn = _label("凡尘落村", font_cn, 32, GOLD)
	left.add_child(lbl_realm_cn)
	lbl_rank = _label("Qi Gathering · 炼气期", font_body, 15, SOFT)
	left.add_child(lbl_rank)
	var qi_wrap := HBoxContainer.new()
	qi_wrap.add_theme_constant_override("separation", 10)
	left.add_child(qi_wrap)
	qi_bar = ProgressBar.new()
	qi_bar.custom_minimum_size = Vector2(190, 12)
	qi_bar.show_percentage = false
	qi_bar.max_value = 100.0
	qi_bar.value = 100.0
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(0.08, 0.1, 0.15, 0.65)
	bg.set_corner_radius_all(5)
	var fill := StyleBoxFlat.new()
	fill.bg_color = Color(0.56, 0.95, 0.86, 0.95)
	fill.set_corner_radius_all(5)
	qi_bar.add_theme_stylebox_override("background", bg)
	qi_bar.add_theme_stylebox_override("fill", fill)
	qi_wrap.add_child(qi_bar)
	lbl_relics = _label("Relics remembered · 0 / 15", font_body, 14, SOFT)
	qi_wrap.add_child(lbl_relics)

	var spacer := Control.new()
	spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(spacer)
	var right := VBoxContainer.new()
	right.alignment = BoxContainer.ALIGNMENT_END
	top.add_child(right)
	lbl_progress = _label("Pilgrimage · 0%", font_title, 18, IVORY, HORIZONTAL_ALIGNMENT_RIGHT)
	right.add_child(lbl_progress)
	right.add_child(_label("Apex Altar lies to the north, past five realms", font_body, 13, SOFT, HORIZONTAL_ALIGNMENT_RIGHT))

	var spacer2 := Control.new()
	spacer2.size_flags_vertical = Control.SIZE_EXPAND_FILL
	vb.add_child(spacer2)
	lbl_hint = _label("WASD walk  ·  Mouse look  ·  Space leap / glide  ·  Shift Wind Step  ·  E Spirit Pulse  ·  J Chronicle  ·  M mute  ·  [ ] music  ·  - = sound  ·  Esc pause", font_body, 15, Color(0.88, 0.84, 0.76, 0.85), HORIZONTAL_ALIGNMENT_CENTER)
	vb.add_child(lbl_hint)
	lbl_sound = _label("Sound muted  ·  press M to unmute", font_body, 14, GOLD, HORIZONTAL_ALIGNMENT_CENTER)
	lbl_sound.visible = false
	vb.add_child(lbl_sound)


func _build_banner_and_toast() -> void:
	var banner_center := CenterContainer.new()
	banner_center.set_anchors_preset(Control.PRESET_TOP_WIDE)
	banner_center.offset_top = 92
	banner_center.offset_bottom = 250
	banner_center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(banner_center)
	banner_box = VBoxContainer.new()
	banner_box.modulate.a = 0.0
	banner_box.alignment = BoxContainer.ALIGNMENT_CENTER
	banner_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
	banner_center.add_child(banner_box)
	lbl_banner_cn = _label("凡尘落村", font_cn, 56, GOLD, HORIZONTAL_ALIGNMENT_CENTER)
	banner_box.add_child(lbl_banner_cn)
	lbl_banner_name = _label("Mortal Valley", font_title, 34, IVORY, HORIZONTAL_ALIGNMENT_CENTER)
	banner_box.add_child(lbl_banner_name)
	lbl_banner_sub = _label("", font_body, 17, SOFT, HORIZONTAL_ALIGNMENT_CENTER)
	lbl_banner_sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	lbl_banner_sub.custom_minimum_size = Vector2(720, 0)
	banner_box.add_child(lbl_banner_sub)

	var bt_center := CenterContainer.new()
	bt_center.set_anchors_preset(Control.PRESET_TOP_WIDE)
	bt_center.offset_top = 60
	bt_center.offset_bottom = 100
	bt_center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(bt_center)
	lbl_breakthrough = _label("", font_title, 20, GOLD, HORIZONTAL_ALIGNMENT_CENTER)
	lbl_breakthrough.modulate.a = 0.0
	bt_center.add_child(lbl_breakthrough)

	var toast_center := CenterContainer.new()
	toast_center.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	toast_center.offset_top = -230
	toast_center.offset_bottom = -70
	toast_center.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(toast_center)
	toast_panel = PanelContainer.new()
	toast_panel.add_theme_stylebox_override("panel", _panel_style(0.62, 8))
	toast_panel.custom_minimum_size = Vector2(640, 0)
	toast_panel.modulate.a = 0.0
	toast_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	toast_center.add_child(toast_panel)
	var tv := VBoxContainer.new()
	tv.add_theme_constant_override("separation", 6)
	toast_panel.add_child(tv)
	lbl_toast_title = _label("", font_title, 21, GOLD, HORIZONTAL_ALIGNMENT_CENTER)
	tv.add_child(lbl_toast_title)
	lbl_toast_body = _label("", font_body, 16, IVORY, HORIZONTAL_ALIGNMENT_CENTER)
	lbl_toast_body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	tv.add_child(lbl_toast_body)


func _build_dialogue() -> void:
	var bottom := CenterContainer.new()
	bottom.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	bottom.offset_top = -270
	bottom.offset_bottom = -54
	bottom.mouse_filter = Control.MOUSE_FILTER_IGNORE
	dialogue_root = bottom
	bottom.visible = false
	add_child(bottom)
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", _panel_style(0.76, 10))
	panel.custom_minimum_size = Vector2(700, 0)
	panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bottom.add_child(panel)
	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 16)
	hb.mouse_filter = Control.MOUSE_FILTER_IGNORE
	panel.add_child(hb)
	_dlg_portrait_panel = PanelContainer.new()
	_dlg_portrait_panel.custom_minimum_size = Vector2(88, 88)
	_dlg_portrait_panel.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_dlg_portrait_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hb.add_child(_dlg_portrait_panel)
	var pv := CenterContainer.new()
	pv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_dlg_portrait_panel.add_child(pv)
	lbl_dlg_cn = _label("道", font_cn, 46, IVORY, HORIZONTAL_ALIGNMENT_CENTER)
	pv.add_child(lbl_dlg_cn)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 4)
	vb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	vb.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hb.add_child(vb)
	lbl_dlg_name = _label("", font_title, 23, GOLD)
	vb.add_child(lbl_dlg_name)
	lbl_dlg_role = _label("", font_body, 14, SOFT)
	vb.add_child(lbl_dlg_role)
	lbl_dlg_line = _label("", font_body, 18, IVORY)
	lbl_dlg_line.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	lbl_dlg_line.custom_minimum_size = Vector2(530, 56)
	vb.add_child(lbl_dlg_line)
	lbl_dlg_prompt = _label("", font_body, 13, GOLD)
	vb.add_child(lbl_dlg_prompt)


## Show one dialogue line with the speaker's name, role and a coloured seal.
func show_dialogue(spot: Dictionary, line_index: int) -> void:
	if dialogue_root == null:
		return
	var lines: Array = spot["lines"]
	var total: int = lines.size()
	var idx: int = clampi(line_index, 0, total - 1)
	_dialogue_open = true
	dialogue_root.visible = true
	lbl_dlg_name.text = String(spot["name"])
	lbl_dlg_cn.text = String(spot["chinese"])
	lbl_dlg_role.text = String(spot["role"])
	lbl_dlg_line.text = String(lines[idx])
	lbl_dlg_prompt.text = "[E] / Click — continue    ·    [Esc] — step away      %d / %d" % [idx + 1, total]
	var col: Color = Color(String(spot["color"]))
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(col.r, col.g, col.b, 0.22)
	sb.border_color = col
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(44)
	_dlg_portrait_panel.add_theme_stylebox_override("panel", sb)


func hide_dialogue() -> void:
	_dialogue_open = false
	if dialogue_root != null:
		dialogue_root.visible = false


func _overlay_root() -> CenterContainer:
	var c := CenterContainer.new()
	c.set_anchors_preset(Control.PRESET_FULL_RECT)
	c.visible = false
	add_child(c)
	var shade := ColorRect.new()
	shade.color = Color(0.02, 0.025, 0.05, 0.62)
	shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	c.add_child(shade)
	return c


func _audio_row(text: String, slider: HSlider) -> HBoxContainer:
	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_CENTER
	row.add_theme_constant_override("separation", 14)
	var l := _label(text, font_body, 16, SOFT)
	l.custom_minimum_size = Vector2(150, 0)
	row.add_child(l)
	row.add_child(slider)
	return row


func _audio_slider(initial: float) -> HSlider:
	var s := HSlider.new()
	s.min_value = -24.0
	s.max_value = 6.0
	s.step = 1.0
	s.value = initial
	s.custom_minimum_size = Vector2(280, 24)
	return s


func _on_music_slider(value: float) -> void:
	if not _syncing_sliders:
		music_slider_changed.emit(value)


func _on_sfx_slider(value: float) -> void:
	if not _syncing_sliders:
		sfx_slider_changed.emit(value)


## Move the pause-menu volume sliders to the current trims (dB).
func set_audio_values(music_db: float, sfx_db: float) -> void:
	if music_slider == null or sfx_slider == null:
		return
	if absf(music_slider.value - music_db) < 0.01 and absf(sfx_slider.value - sfx_db) < 0.01:
		return
	_syncing_sliders = true
	music_slider.value = clampf(music_db, -24.0, 6.0)
	sfx_slider.value = clampf(sfx_db, -24.0, 6.0)
	_syncing_sliders = false


func _build_pause() -> void:
	pause_root = _overlay_root()
	var pc := PanelContainer.new()
	pc.add_theme_stylebox_override("panel", _panel_style(0.78, 10))
	pause_root.add_child(pc)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 14)
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	pc.add_child(vb)
	vb.add_child(_label("遁 · PAUSED", font_title, 42, IVORY, HORIZONTAL_ALIGNMENT_CENTER))
	vb.add_child(_label("The world waits; the stream keeps flowing.", font_body, 16, SOFT, HORIZONTAL_ALIGNMENT_CENTER))
	music_slider = _audio_slider(0.0)
	music_slider.value_changed.connect(_on_music_slider)
	vb.add_child(_audio_row("Music volume", music_slider))
	sfx_slider = _audio_slider(0.0)
	sfx_slider.value_changed.connect(_on_sfx_slider)
	vb.add_child(_audio_row("Effects volume", sfx_slider))
	vb.add_child(_label("Music and effects trims are kept with your pilgrimage.", font_body, 13, SOFT, HORIZONTAL_ALIGNMENT_CENTER))
	var btn_resume := _button("Resume the walk   [Esc]", 22)
	btn_resume.pressed.connect(func(): resume_requested.emit())
	vb.add_child(btn_resume)
	var btn_title := _button("Return to the title", 20)
	btn_title.pressed.connect(func(): title_requested.emit())
	vb.add_child(btn_title)


func _build_end() -> void:
	end_root = _overlay_root()
	var ec := PanelContainer.new()
	ec.add_theme_stylebox_override("panel", _panel_style(0.72, 10))
	end_root.add_child(ec)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 12)
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	ec.add_child(vb)
	vb.add_child(_label("九霄神庭", font_cn, 56, GOLD, HORIZONTAL_ALIGNMENT_CENTER))
	lbl_end = _label("The Soulstream receives you", font_title, 36, IVORY, HORIZONTAL_ALIGNMENT_CENTER)
	vb.add_child(lbl_end)
	lbl_end_stats = _label("", font_body, 18, SOFT, HORIZONTAL_ALIGNMENT_CENTER)
	vb.add_child(lbl_end_stats)
	vb.add_child(_label("Press R to walk the long road again", font_title, 20, GOLD, HORIZONTAL_ALIGNMENT_CENTER))
	var btn_restart := _button("Walk again", 20)
	btn_restart.pressed.connect(func(): restart_requested.emit())
	vb.add_child(btn_restart)
	var btn_title2 := _button("Return to the title", 18)
	btn_title2.pressed.connect(func(): title_requested.emit())
	vb.add_child(btn_title2)


func _build_journal() -> void:
	journal_root = _overlay_root()
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", _panel_style(0.82, 10))
	panel.custom_minimum_size = Vector2(780, 520)
	journal_root.add_child(panel)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	panel.add_child(vb)
	vb.add_child(_label("游历志 · CHRONICLE OF THE PILGRIMAGE", font_title, 24, GOLD, HORIZONTAL_ALIGNMENT_CENTER))
	journal_text = _label("", font_body, 15, IVORY)
	journal_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	journal_text.custom_minimum_size = Vector2(730, 400)
	vb.add_child(journal_text)
	vb.add_child(_label("Press J or Esc to close", font_body, 14, SOFT, HORIZONTAL_ALIGNMENT_CENTER))


func refresh_journal(sim: SimState) -> void:
	var lines: Array = []
	lines.append("Cultivation: %s · %s" % [sim.cultivation_stage_name, sim.cultivation_chinese])
	lines.append("Highest realm reached: %s" % WorldData.REALMS[sim.highest_realm_reached]["name"])
	lines.append("Relics remembered: %d / %d" % [sim.discovered_relic_ids.size(), WorldData.RELIC_SECRETS.size()])
	lines.append("")
	var last_realm := -1
	for relic in WorldData.RELIC_SECRETS:
		var ri := int(relic["realm_index"])
		if ri != last_realm:
			last_realm = ri
			var cfg: Dictionary = WorldData.REALMS[ri]
			lines.append("— %s · %s —" % [cfg["name"], cfg["chinese_title"]])
		if sim.discovered_relic_ids.has(relic["id"]):
			lines.append("  ◆ %s — %s" % [relic["title"], relic["inscription"]])
		else:
			lines.append("  ◇ · · ·  (something waits beside the road)")
		lines.append("")
	journal_text.text = "\n".join(lines)


func show_breakthrough(stage: Dictionary) -> void:
	lbl_breakthrough.text = "Breakthrough  ·  %s  %s" % [stage["name"], stage["chinese"]]
	_breakthrough_timer = 3.8


func set_journal_open(open: bool) -> void:
	_journal_open = open
	journal_root.visible = open


func set_muted(muted: bool) -> void:
	lbl_sound.visible = muted


## Title prompt follows whether a save exists: the next Enter continues it.
func set_has_save(has_save: bool) -> void:
	if title_prompt != null:
		title_prompt.text = "Click or press Enter to continue the pilgrimage" if has_save else "Click or press Enter to begin the pilgrimage"


func update_hud(sim: SimState, delta: float, title_active: bool, paused: bool, music_db := 1000.0, sfx_db := 1000.0) -> void:
	if paused and music_db < 100.0:
		set_audio_values(music_db, sfx_db if sfx_db < 100.0 else music_db)
	title_root.visible = title_active
	hud_root.visible = not title_active
	pause_root.visible = paused
	end_root.visible = sim.phase == "gameover"
	if not _journal_open:
		journal_root.visible = false
	if dialogue_root != null:
		dialogue_root.visible = _dialogue_open and not title_active and not paused and sim.phase == "playing"

	var cfg: Dictionary = WorldData.REALMS[WorldData.get_realm_index_at_z(sim.z)]
	lbl_realm.text = String(cfg["name"])
	lbl_realm_cn.text = String(cfg["chinese_title"])
	lbl_rank.text = "%s · %s" % [sim.cultivation_stage_name, sim.cultivation_chinese]
	qi_bar.value = clampf(sim.qi / sim.max_qi * 100.0, 0.0, 100.0)
	qi_bar.add_theme_stylebox_override("fill", _qi_fill(cfg["accent"]))
	lbl_relics.text = "Relics remembered · %d / %d" % [sim.discovered_relic_ids.size(), WorldData.RELIC_SECRETS.size()]
	var pct: float = clampf((545.0 - sim.z) / (545.0 + 840.0), 0.0, 1.0) * 100.0
	lbl_progress.text = "Pilgrimage · %d%%" % int(pct)

	# Hint bar fades out after a while in play.
	if not title_active:
		_hint_timer += delta
	lbl_hint.modulate.a = clampf(1.0 - (_hint_timer - 14.0) / 4.0, 0.0, 1.0) * 0.85

	# Realm banner.
	if sim.active_realm_banner != null:
		var b: Dictionary = sim.active_realm_banner
		var timer: float = float(b["timer"])
		var a: float = clampf(minf((5.0 - timer) / 0.6, timer / 1.2), 0.0, 1.0)
		lbl_banner_name.text = String(b["name"])
		lbl_banner_cn.text = String(b["chinese_title"])
		lbl_banner_sub.text = String(b["subtitle"])
		banner_box.modulate.a = a
	else:
		banner_box.modulate.a = 0.0

	# Relic toast.
	if sim.active_relic_toast != null:
		var t: Dictionary = sim.active_relic_toast
		var tt: float = float(t["timer"])
		var a2: float = clampf(minf((6.5 - tt) / 0.45, tt / 0.9), 0.0, 1.0)
		lbl_toast_title.text = String(t["title"])
		lbl_toast_body.text = String(t["inscription"])
		toast_panel.modulate.a = a2
	elif sim.active_place_toast != null:
		var pt: Dictionary = sim.active_place_toast
		var ptimer: float = float(pt["timer"])
		var pa: float = clampf(minf((6.5 - ptimer) / 0.45, ptimer / 0.9), 0.0, 1.0)
		lbl_toast_title.text = String(pt["title"])
		lbl_toast_body.text = String(pt["inscription"])
		toast_panel.modulate.a = pa
	else:
		toast_panel.modulate.a = 0.0

	# Breakthrough line.
	if _breakthrough_timer > 0.0:
		_breakthrough_timer -= delta
		lbl_breakthrough.modulate.a = clampf(minf(_breakthrough_timer / 0.5, (3.8 - _breakthrough_timer) / 0.4), 0.0, 1.0)
	else:
		lbl_breakthrough.modulate.a = 0.0

	if sim.phase == "gameover":
		lbl_end_stats.text = "Stages walked: %s · Relics remembered: %d / %d · Time: %d:%02d" % [
			sim.cultivation_stage_name, sim.discovered_relic_ids.size(), WorldData.RELIC_SECRETS.size(),
			int(sim.elapsed_seconds) / 60, int(sim.elapsed_seconds) % 60]


func _qi_fill(accent: Color) -> StyleBoxFlat:
	var fill := StyleBoxFlat.new()
	fill.bg_color = accent.lerp(Color(0.7, 1.0, 0.95), 0.4)
	fill.set_corner_radius_all(5)
	return fill

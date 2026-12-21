// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Etat de partie : recoit les evenements du journal, rend ce que l'interface doit afficher.

pub use crate::advice::{Advice, AdviceCode};
use crate::advice::advice;
use crate::data::{Build, Chapter, GameData, L10n, SkillGroup, Tip, TipKind};
use crate::logline::LogEvent;
use crate::progress::Progress;
use crate::tail::TailItem;
use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum LevelStatus {
    Above,
    Equal,
    Below,
    Unknown,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum LogStatus {
    Ok,
    Missing,
    UnsupportedLanguage,
}

/// Ce qui vient de se passer, pour les surbrillances de l'interface.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Alert {
    Zone,
    Level,
    Palier,
    Death,
    Under,
    Perm,
    Advice,
    Lore,
    /// Premiere entree du personnage dans cette zone (ville comprise).
    First,
    /// L'arbre des passifs vient de s'ouvrir dans le jeu.
    Tree,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CharacterView {
    pub name: String,
    pub class: String,
    pub level: Option<u32>,
}

/// Le point passif du niveau en cours, et les suivants.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PassiveView {
    /// Rang du point dans le build, a partir de 1.
    pub number: u32,
    pub total: u32,
    /// Points gagnes par les niveaux et pas encore declares places.
    pub due: u32,
    pub name: String,
    pub kind: crate::passives::PointKind,
    pub stat: String,
    pub next: Vec<crate::passives::PassivePoint>,
}

/// Le prochain point d'ascendance du build.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AscendView {
    pub number: u32,
    pub total: u32,
    pub name: String,
    pub kind: crate::passives::PointKind,
    pub stat: String,
    /// Le joueur sort d'une epreuve : c'est le moment de le proposer.
    pub offered: bool,
    /// Points d'ascendance a placer.
    pub due: u32,
    /// Des points sont deja coches : il peut revenir en arriere.
    pub undo: bool,
}

/// Combien de choses le joueur a cochees, sur combien.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize)]
pub struct Count {
    pub done: u32,
    pub total: u32,
}

/// Ce que le joueur a deja valide, pour y revenir depuis les reglages.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Checks {
    pub passives: Count,
    pub ascend: Count,
    pub steps: Count,
    pub quests: Count,
    /// Derniere recompense de quete cochee, et si elle est de la zone en cours.
    pub last_quest: Option<L10n>,
    pub last_here: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ZoneView {
    pub id: String,
    pub act: Option<u32>,
    pub level: Option<u32>,
    /// Noms par langue ; la cle "log" porte le nom lu dans le journal (langue du jeu).
    pub names: L10n,
    pub known: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BuildStepView {
    pub level: u32,
    pub skill: L10n,
    pub detail: L10n,
    /// Le personnage vient d'atteindre ce palier.
    pub reached: bool,
    /// Rang de ce palier dans le build (a partir de 1) et nombre de paliers.
    pub index: u32,
    pub count: u32,
    /// Le joueur a deja coche un palier : il peut revenir en arriere.
    pub undo: bool,
    /// Les competences de ce palier, avec leurs soutiens.
    pub skills: Vec<SkillGroup>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub character: Option<CharacterView>,
    pub zone: Option<ZoneView>,
    pub status: LevelStatus,
    pub tips: Vec<Tip>,
    pub build_step: Option<BuildStepView>,
    pub build_name: Option<String>,
    /// Point passif a prendre a ce niveau.
    pub passive: Option<PassiveView>,
    /// L'arbre des passifs (ou un autre ecran plein) est ouvert dans le jeu : c'est le moment d'aider a placer.
    pub tree_open: bool,
    /// Prochain point d'ascendance.
    pub ascend: Option<AscendView>,
    /// Toutes les competences accessibles du build, avec leurs soutiens.
    pub skills: Vec<SkillGroup>,
    /// En ville : c'est la que le joueur regle ses gemmes, la liste est montree entiere.
    pub town: bool,
    pub checks: Checks,
    /// Le build a une page a rouvrir : "ninja", "guide", ou rien.
    pub build_page: Option<&'static str>,
    pub advice: Option<Advice>,
    /// Chapitres vecus, du plus ancien au plus recent.
    pub chapters: Vec<Chapter>,
    /// Rang, dans `chapters`, du recit de la derniere zone a recit ou le joueur est entre.
    pub current_chapter: Option<usize>,
    /// Zone dont le recit est le recit courant (pour la lecture a voix haute).
    pub story_zone: Option<String>,
    pub session_seconds: u64,
    pub session_deaths: u32,
    /// Morts dans la zone en cours.
    pub zone_deaths: u32,
    pub log_status: LogStatus,
    /// La boutique (ou un ecran que le journal ne nomme pas) est ouverte : le clavier y sert a taper, pas a jouer.
    #[serde(skip)]
    pub shop: bool,
    /// Combien de fois le jeu a ouvert son clavier a l'ecran : un nouveau compte, c'est qu'on tape a la manette.
    #[serde(skip)]
    pub virtual_keyboards: u32,
}

struct CurrentZone {
    id: String,
    log_level: u32,
    scene: Option<String>,
}

pub struct GameState {
    data: GameData,
    build: Option<Build>,
    progress: Progress,
    /// Nom du personnage suivi ; "" tant qu'aucun n'est identifie.
    character: String,
    zone: Option<CurrentZone>,
    deaths_in_zone: u32,
    session_deaths: u32,
    session_start: Option<u64>,
    /// Niveau du palier que le personnage vient d'atteindre.
    reached_step: Option<u32>,
    /// Derniere zone a recit ou le joueur est entre (pas une ville).
    story_zone: Option<String>,
    log_status: LogStatus,
    /// Autre nom vu en montee de niveau : adopte s'il recommence (nouveau personnage du joueur).
    candidate: Option<String>,
    /// Le personnage suivi a ete vu dans le journal depuis la derniere connexion du joueur.
    confirmed: bool,
    tree_open: bool,
    shop: bool,
    virtual_keyboards: u32,
}

/// Points donnes par une epreuve d'ascendance.
const TRIAL_POINTS: u32 = 2;

/// Salles des deux epreuves d'ascendance (Sekhemas, Chaos), entree comprise.
fn is_trial(id: &str) -> bool {
    id == "g2_13" || ["sanctum", "g3_10", "ultimatum", "trialmaster"].iter().any(|p| id.starts_with(p))
}

/// Deux variantes d'une zone peuvent porter le meme recit.
fn same_story(a: &Chapter, b: &Chapter) -> bool {
    a.title == b.title && a.long == b.long
}

impl GameState {
    pub fn new(data: GameData, build: Option<Build>, progress: Progress) -> Self {
        let character = progress.last_character.clone().unwrap_or_default();
        GameState {
            data,
            build,
            progress,
            character,
            zone: None,
            deaths_in_zone: 0,
            session_deaths: 0,
            story_zone: None,
            session_start: None,
            reached_step: None,
            log_status: LogStatus::Ok,
            candidate: None,
            confirmed: false,
            tree_open: false,
            shop: false,
            virtual_keyboards: 0,
        }
    }

    pub fn progress(&self) -> &Progress {
        &self.progress
    }

    /// Le joueur dit quel personnage il joue ("" : un autre, que le jeu nommera a sa premiere montee de niveau).
    pub fn choose_character(&mut self, name: &str) {
        self.candidate = None;
        self.reached_step = None;
        let was = std::mem::replace(&mut self.character, name.to_string());
        self.confirmed = !name.is_empty();
        if name.is_empty() {
            // Toujours le meme personnage sans nom : ce qu'il a coche reste.
            if !was.is_empty() {
                self.progress.characters.remove("");
            }
            self.progress.last_character = None;
        } else {
            self.progress.character_mut(name);
            self.progress.last_character = Some(name.to_string());
        }
    }

    /// Retire un personnage de la liste (supprime dans le jeu, ou ajoute par erreur).
    pub fn forget_character(&mut self, name: &str) {
        self.progress.characters.remove(name);
        if self.progress.last_character.as_deref() == Some(name) {
            self.progress.last_character = None;
        }
        if self.character == name {
            self.choose_character("");
        }
    }

    /// Les personnages connus : (nom, classe, niveau), par nom.
    pub fn known_characters(&self) -> Vec<(String, String, Option<u32>)> {
        self.progress.characters.iter().filter(|(n, _)| !n.is_empty()).map(|(n, c)| (n.clone(), c.class.clone(), c.level)).collect()
    }

    /// Nom et classe du personnage suivi ("" si aucun).
    pub fn current_character(&self) -> (String, String) {
        (self.character.clone(), self.progress.character(&self.character).map(|c| c.class.clone()).unwrap_or_default())
    }

    pub fn set_build(&mut self, build: Option<Build>) {
        self.build = build;
        self.reached_step = None;
    }

    /// Le build, s'il convient a la classe du personnage (un build sans classe convient a tous).
    fn active_build(&self) -> Option<&Build> {
        let build = self.build.as_ref()?;
        let class = self.progress.character(&self.character).map(|c| c.class.to_lowercase()).unwrap_or_default();
        (build.classes.is_empty() || class.is_empty() || build.classes.iter().any(|k| k.to_lowercase() == class)).then_some(build)
    }

    /// Le joueur dit avoir pris le palier affiche (+1) ou revient au precedent (-1). Rend vrai si quelque chose change.
    pub fn step_build(&mut self, delta: i32) -> bool {
        let Some(build) = self.active_build() else { return false };
        let done = self.progress.character(&self.character).map_or(0, |c| c.step_done);
        let to = if delta > 0 {
            match self.build_step() {
                Some(shown) => shown.level,
                None => return false,
            }
        } else {
            build.steps.iter().map(|s| s.level).filter(|l| *l < done).max().unwrap_or(0)
        };
        if to == done {
            return false;
        }
        self.reached_step = None;
        self.progress.character_mut(&self.character).step_done = to;
        true
    }

    /// Le joueur declare avoir place (ou retire) des points passifs du build. Rend vrai si quelque chose change.
    pub fn step_passive(&mut self, delta: i32) -> bool {
        if self.build_has_tree_ids() {
            return self.step_tree(delta);
        }
        let Some(total) = self.active_build().map(|b| b.passives.len() as i64) else { return false };
        let c = self.progress.character_mut(&self.character);
        let taken = (i64::from(c.passives_taken) + i64::from(delta)).clamp(0, total) as u32;
        let changed = taken != c.passives_taken;
        c.passives_taken = taken;
        changed
    }

    /// Les points du build portent le nom que le jeu ecrit dans son journal : ils se cochent tout seuls.
    fn build_has_tree_ids(&self) -> bool {
        self.active_build().is_some_and(|b| !b.passives.is_empty() && b.passives.iter().all(|p| !p.id.is_empty()))
    }

    /// Pour chaque point du build : deja pris ?
    fn passives_done(&self) -> Vec<bool> {
        let Some(b) = self.active_build() else { return Vec::new() };
        let c = self.progress.character(&self.character);
        let taken = c.map_or(0, |c| c.passives_taken) as usize;
        let ids = self.build_has_tree_ids();
        b.passives.iter().enumerate().map(|(i, p)| if ids { c.is_some_and(|c| c.tree.contains(&p.id)) } else { i < taken }).collect()
    }

    /// Coche a la main (les points pris avant l'appli) le point affiche, ou defait le dernier coche du build.
    fn step_tree(&mut self, delta: i32) -> bool {
        let points: Vec<String> = self.active_build().map(|b| b.passives.iter().map(|p| p.id.clone()).collect()).unwrap_or_default();
        let mut changed = false;
        for _ in 0..delta.unsigned_abs() {
            let done = self.passives_done();
            let pick = if delta > 0 { done.iter().position(|d| !d) } else { done.iter().rposition(|d| *d) };
            let Some(i) = pick else { break };
            let c = self.progress.character_mut(&self.character);
            if delta > 0 { c.tree.insert(points[i].clone()) } else { c.tree.remove(&points[i]) };
            changed = true;
        }
        self.sync_passives_taken();
        changed
    }

    /// Le compteur garde le nombre de points du build pris (il sert aux comptes du menu).
    fn sync_passives_taken(&mut self) {
        if self.build_has_tree_ids() {
            let n = self.passives_done().iter().filter(|d| **d).count() as u32;
            self.progress.character_mut(&self.character).passives_taken = n;
        }
    }

    fn open_tree(&mut self, alerts: &mut Vec<Alert>) {
        if !self.tree_open {
            self.tree_open = true;
            alerts.push(Alert::Tree);
        }
    }

    /// Le jeu dit qu'un point de l'arbre vient d'etre pris (ou rendu).
    fn place_passive(&mut self, id: String, taken: bool) {
        let c = self.progress.character_mut(&self.character);
        if taken {
            c.tree.insert(id);
        } else {
            c.tree.remove(&id);
        }
        self.sync_passives_taken();
    }

    /// Page du build en cours.
    pub fn build_page(&self) -> Option<String> {
        self.active_build().and_then(Build::page).map(str::to_string)
    }

    /// Le joueur dit avoir pris (+1) ou pas (-1) un point d'ascendance du build.
    pub fn step_ascend(&mut self, delta: i32) -> bool {
        let Some(total) = self.active_build().map(|b| b.ascendancy.len() as i64) else { return false };
        let c = self.progress.character_mut(&self.character);
        let taken = (i64::from(c.ascend_taken) + i64::from(delta)).clamp(0, total) as u32;
        let changed = taken != c.ascend_taken;
        if changed && c.ascend_due > 0 {
            c.ascend_due = if delta > 0 { c.ascend_due - 1 } else { (c.ascend_due + 1).min(TRIAL_POINTS) };
        }
        c.ascend_taken = taken;
        changed
    }

    /// « Pas reussi » : la proposition disparait jusqu'a la prochaine epreuve.
    pub fn dismiss_ascend(&mut self) -> bool {
        let c = self.progress.character_mut(&self.character);
        std::mem::take(&mut c.ascend_due) > 0
    }

    /// Coche la recompense `key`.
    pub fn quest_done(&mut self, key: &str) -> bool {
        let known = self.data.perm_tips().iter().any(|(k, _)| k == key);
        let c = self.progress.character_mut(&self.character);
        if !known || c.quests_done.iter().any(|k| k == key) {
            return false;
        }
        c.quests_done.push(key.to_string());
        true
    }

    /// Depuis les reglages : coche la recompense suivante de la campagne (+1), ou decoche la derniere (-1).
    pub fn step_quest(&mut self, delta: i32) -> bool {
        if delta < 0 {
            return self.progress.character_mut(&self.character).quests_done.pop().is_some();
        }
        let done = self.progress.character(&self.character).map(|c| c.quests_done.clone()).unwrap_or_default();
        let next = self.data.perm_tips().into_iter().map(|(k, _)| k).find(|k| !done.contains(k));
        next.is_some_and(|k| self.quest_done(&k))
    }

    fn in_town(&self) -> bool {
        self.zone.as_ref().and_then(|z| self.data.zone(&z.id)).is_some_and(|z| z.town)
    }

    /// Une epreuve vient de finir ? Elle a peut-etre donne des points : on les propose jusqu'a la zone de combat suivante.
    fn after_trial(&mut self, id: &str) {
        let left = self.zone.as_ref().is_some_and(|z| is_trial(&z.id.to_lowercase())) && !is_trial(&id.to_lowercase());
        let town = self.data.zone(id).is_some_and(|z| z.town);
        let same = self.zone.as_ref().is_some_and(|z| z.id == id);
        let total = self.active_build().map_or(0, |b| b.ascendancy.len() as u32);
        let c = self.progress.character_mut(&self.character);
        if left {
            c.ascend_due = TRIAL_POINTS.min(total.saturating_sub(c.ascend_taken));
        } else if !town && !same {
            c.ascend_due = 0;
        }
    }

    fn ascend(&self) -> Option<AscendView> {
        let points = &self.active_build()?.ascendancy;
        let (taken, due) = self.progress.character(&self.character).map_or((0, 0), |c| (c.ascend_taken, c.ascend_due));
        let p = points.get(taken as usize)?;
        Some(AscendView { number: taken + 1, total: points.len() as u32, name: p.name.clone(), kind: p.kind, stat: p.stat.clone(), offered: due > 0, due, undo: taken > 0 })
    }

    /// Les competences du build deja accessibles ; celles de l'ascendance, des qu'un point y est pris.
    fn skills(&self) -> Vec<SkillGroup> {
        let Some(build) = self.active_build() else { return Vec::new() };
        let ascended = self.progress.character(&self.character).is_some_and(|c| c.ascend_taken > 0);
        let level = self.level();
        build.skills.iter().filter(|s| if s.level == 0 { ascended } else { level.is_none_or(|l| s.level <= l) }).cloned().collect()
    }

    fn checks(&self) -> Checks {
        let none = Default::default();
        let c = self.progress.character(&self.character).unwrap_or(&none);
        let mut out = Checks::default();
        if let Some(b) = self.active_build() {
            let at = |done: u32, total: usize| Count { done: done.min(total as u32), total: total as u32 };
            out.passives = at(c.passives_taken, b.passives.len());
            out.ascend = at(c.ascend_taken, b.ascendancy.len());
            out.steps = at(b.steps.iter().filter(|s| s.level <= c.step_done).count() as u32, b.steps.len());
        }
        let tips = self.data.perm_tips();
        out.quests = Count { done: c.quests_done.len() as u32, total: tips.len() as u32 };
        out.last_quest = c.quests_done.last().and_then(|k| tips.iter().find(|(x, _)| x == k)).map(|(_, t)| t.text.clone());
        out.last_here = c.quests_done.last().and_then(|k| k.split(':').next()).is_some_and(|z| self.zone.as_ref().is_some_and(|here| here.id.eq_ignore_ascii_case(z)));
        out
    }

    /// Les astuces de la zone : un bonus coche n'est plus annonce ; le choix du build s'y ajoute.
    fn tips(&self) -> Vec<Tip> {
        let Some(z) = self.zone.as_ref() else { return Vec::new() };
        let id = z.id.to_lowercase();
        let done = self.progress.character(&self.character).map(|c| c.quests_done.as_slice()).unwrap_or_default();
        let picks = self.active_build().and_then(|b| b.quests.get(&id)).cloned().unwrap_or_default();
        let mut out = Vec::new();
        for (i, tip) in self.data.content(&id).map(|c| c.tips.as_slice()).unwrap_or_default().iter().enumerate() {
            let mut tip = tip.clone();
            if tip.kind == TipKind::Perm {
                tip.key = format!("{id}:{i}");
                if done.contains(&tip.key) {
                    continue;
                }
                tip.pick = picks.clone();
            }
            out.push(tip);
        }
        out
    }

    fn level(&self) -> Option<u32> {
        self.progress.character(&self.character).and_then(|c| c.level)
    }

    /// Niveau de la zone en cours : celui du journal, sauf en ville (pas de niveau).
    fn zone_level(&self) -> Option<u32> {
        let z = self.zone.as_ref()?;
        match self.data.zone(&z.id) {
            Some(known) if known.town => None,
            _ => Some(z.log_level),
        }
    }

    fn current_advice(&self) -> Option<Advice> {
        advice(self.level(), self.zone_level(), self.deaths_in_zone)
    }

    /// Cette ligne concerne-t-elle le personnage du joueur ? Les lignes sur d'autres joueurs (groupe, /whois)
    /// sont ignorees ; un nouveau personnage est adopte a sa deuxieme montee de niveau d'affilee.
    fn accept(&mut self, name: &str, is_level_up: bool) -> bool {
        if self.log_status == LogStatus::UnsupportedLanguage {
            self.log_status = LogStatus::Ok;
        }
        // Depuis la connexion, rien n'a encore confirme le personnage suivi : la premiere montee de niveau fait foi.
        let first_since_login = is_level_up && !self.confirmed;
        if name == self.character || self.character.is_empty() || self.progress.characters.contains_key(name) || first_since_login || is_level_up && self.candidate.as_deref() == Some(name) {
            self.candidate = None;
            self.confirmed = true;
            return true;
        }
        self.candidate = is_level_up.then(|| name.to_string());
        false
    }

    fn set_character(&mut self, name: &str, class: Option<&str>, level: Option<u32>) {
        // Meme nom, mais autre classe ou niveau plus bas : le personnage a ete supprime puis recree.
        let recreated = self.progress.character(name).is_some_and(|c| {
            class.is_some_and(|k| !c.class.is_empty() && c.class != k) || matches!((level, c.level), (Some(new), Some(old)) if new < old)
        });
        if recreated {
            self.progress.characters.remove(name);
            if self.character == name {
                self.reached_step = None;
            }
        }
        if self.character.is_empty() {
            // Premiere identification : ce qui a ete vecu sans nom appartient a ce personnage.
            if let Some(anonymous) = self.progress.characters.remove("") {
                let c = self.progress.character_mut(name);
                c.visited.extend(anonymous.visited);
                // Ce qu'il a coche avant d'etre nomme aussi (sans jamais defaire ce que l'on savait de lui).
                c.passives_taken = c.passives_taken.max(anonymous.passives_taken);
                c.tree.extend(anonymous.tree);
                c.step_done = c.step_done.max(anonymous.step_done);
                c.ascend_taken = c.ascend_taken.max(anonymous.ascend_taken);
                for k in anonymous.quests_done {
                    if !c.quests_done.contains(&k) {
                        c.quests_done.push(k);
                    }
                }
            }
        }
        self.character = name.to_string();
        self.progress.last_character = Some(name.to_string());
        let c = self.progress.character_mut(name);
        if let Some(class) = class {
            c.class = class.to_string();
        }
        if level.is_some() {
            c.level = level;
        }
    }

    /// Le jeu ne nomme un personnage qu'a sa premiere montee de niveau. Arriver dans la toute premiere zone
    /// juste apres une connexion, alors que le personnage suivi a deja des niveaux : c'est un nouveau personnage.
    fn detect_new_character(&mut self, id: &str) {
        let first_zone = self.data.first_zone_id() == Some(id);
        if first_zone && !self.confirmed && !self.character.is_empty() && self.level().is_some_and(|l| l > 1) {
            self.character = String::new();
            self.progress.characters.remove("");
            self.progress.character_mut("").level = Some(1);
            self.candidate = None;
            self.reached_step = None;
        }
    }

    /// Entre dans une zone. Rend (premiere visite, le recit a avance).
    fn enter_zone(&mut self, id: &str, log_level: u32) -> (bool, bool) {
        self.detect_new_character(id);
        self.after_trial(id);
        self.zone = Some(CurrentZone { id: id.to_string(), log_level, scene: None });
        self.deaths_in_zone = 0;
        self.reached_step = None;
        if self.data.zone(id).is_some_and(|z| !z.town) && self.data.content(id).is_some_and(|c| c.chapter.is_some()) {
            self.story_zone = Some(id.to_string());
        }
        let chapters_before = self.chapters().len();
        let c = self.progress.character_mut(&self.character);
        let first = c.visited.insert(id.to_string());
        (first, self.chapters().len() > chapters_before)
    }

    fn set_scene(&mut self, name: String) {
        let Some(z) = self.zone.as_mut() else { return };
        z.scene = Some(name);
    }

    /// Les recits des zones que le personnage a reellement visitees, dans l'ordre de la campagne.
    /// Une zone sautee (facultative, ile pas encore faite) ne raconte rien : pas de divulgachage.
    /// Deux variantes d'une meme zone peuvent porter le meme recit : il n'est rendu qu'une fois.
    fn chapters(&self) -> Vec<Chapter> {
        let Some(c) = self.progress.character(&self.character) else { return Vec::new() };
        let mut zones: Vec<_> = c.visited.iter().filter_map(|id| self.data.zone(id)).filter(|z| !z.town).collect();
        zones.sort_by_key(|z| z.order);
        let mut chapters: Vec<Chapter> = Vec::new();
        for (zone, chapter) in zones.iter().filter_map(|z| Some((z, self.data.content(&z.id)?.chapter.as_ref()?))) {
            if !chapters.iter().any(|c| same_story(c, chapter)) {
                chapters.push(Chapter { zone: zone.id.clone(), ..chapter.clone() });
            }
        }
        chapters
    }

    /// Applique un element du journal. Rend ce qui merite une surbrillance.
    pub fn apply(&mut self, item: TailItem, now_secs: u64) -> Vec<Alert> {
        if self.session_start.is_none() {
            self.session_start = Some(now_secs);
        }
        let mut alerts = Vec::new();
        let advice_before = self.current_advice();
        match item {
            TailItem::Missing => self.log_status = LogStatus::Missing,
            TailItem::Found => self.log_status = LogStatus::Ok,
            TailItem::Event(LogEvent::GameStart) => {
                self.tree_open = false;
                self.shop = false;
                self.session_start = Some(now_secs);
                self.session_deaths = 0;
                self.deaths_in_zone = 0;
            }
            TailItem::Event(LogEvent::Zone { level, id }) => {
                self.tree_open = false;
                self.shop = false;
                let (first, story_grew) = self.enter_zone(&id, level);
                alerts.push(Alert::Zone);
                if first {
                    alerts.push(Alert::First);
                }
                if self.status() == LevelStatus::Below {
                    alerts.push(Alert::Under);
                }
                let has_perm = self.data.content(&id).is_some_and(|c| c.tips.iter().any(|t| t.kind == TipKind::Perm));
                if first && has_perm {
                    alerts.push(Alert::Perm);
                }
                if story_grew {
                    alerts.push(Alert::Lore);
                }
            }
            TailItem::Event(LogEvent::SceneName(name)) => {
                // Retour dans une vraie zone : fin de la boutique.
                self.tree_open = false;
                self.shop = false;
                self.set_scene(name);
            }
            TailItem::Event(LogEvent::Panel) => {
                // « (unknown) » : la boutique, ou un ecran que le journal ne nomme pas.
                self.shop = true;
                self.open_tree(&mut alerts);
            }
            TailItem::Event(LogEvent::Passive { id, taken }) => {
                self.open_tree(&mut alerts);
                self.place_passive(id, taken);
            }
            TailItem::Event(LogEvent::Login) => {
                self.tree_open = false;
                self.shop = false;
                self.confirmed = false;
            }
            TailItem::Event(LogEvent::Loaded | LogEvent::Disconnected) => {}
            TailItem::Event(LogEvent::Shop) => self.shop = true,
            TailItem::Event(LogEvent::VirtualKeyboard) => self.virtual_keyboards = self.virtual_keyboards.wrapping_add(1),
            TailItem::Event(LogEvent::UnknownCharacterLine) => {
                if self.log_status == LogStatus::Ok {
                    self.log_status = LogStatus::UnsupportedLanguage;
                }
            }
            TailItem::Event(LogEvent::LevelUp { name, class, level }) => {
                if !self.accept(&name, true) {
                    return alerts;
                }
                self.set_character(&name, Some(&class), Some(level));
                alerts.push(Alert::Level);
                self.reached_step = self.active_build().and_then(|b| b.steps.iter().find(|s| s.level == level)).map(|s| s.level);
                if self.reached_step.is_some() {
                    alerts.push(Alert::Palier);
                }
            }
            TailItem::Event(LogEvent::Death { name }) => {
                if !self.accept(&name, false) {
                    return alerts;
                }
                self.set_character(&name, None, None);
                self.deaths_in_zone += 1;
                self.session_deaths += 1;
                alerts.push(Alert::Death);
            }
            TailItem::Event(LogEvent::Whois { name, class, level }) => {
                if self.accept(&name, false) {
                    self.set_character(&name, Some(&class), Some(level));
                }
            }
        }
        let advice_now = self.current_advice();
        if advice_now.is_some() && advice_now.map(|a| a.code) != advice_before.map(|a| a.code) {
            alerts.push(Alert::Advice);
        } else if alerts.contains(&Alert::Zone) && advice_now.is_some() {
            alerts.push(Alert::Advice);
        }
        alerts
    }

    /// Retrouve personnage, niveau et zone en cours dans le journal existant. Aucune alerte, aucune mort recomptee.
    /// Le recit ne se reconstruit pas depuis le passe : il part de la zone ou le joueur se trouve.
    pub fn seed_from_history(&mut self, events: Vec<LogEvent>) {
        let before = self.progress.characters.clone();
        let placed = self.replay(events);
        // Relire l'ancien journal fait repasser par d'anciens niveaux, plus bas que le niveau connu : ce n'est pas un
        // personnage recree. Si l'on retrouve la meme classe et au moins le meme niveau, tout ce qu'il a coche revient.
        for (name, old) in before.into_iter().filter(|(n, _)| !n.is_empty()) {
            let c = self.progress.character_mut(&name);
            let same = c.class.is_empty() || old.class.is_empty() || c.class == old.class;
            if same && (c.level.is_none() || c.level >= old.level) {
                let now = std::mem::replace(c, old);
                c.visited.extend(now.visited);
                if !now.class.is_empty() {
                    c.class = now.class;
                }
                c.level = now.level.or(c.level);
                c.ascend_due = c.ascend_due.max(now.ascend_due);
            }
        }
        // Les points pris ou rendus dans l'ancien journal, dans l'ordre : pour chaque point, le dernier mot l'emporte.
        let current = self.character.clone();
        for (name, id, taken) in placed {
            self.character = name;
            self.place_passive(id, taken);
        }
        self.character = current;
    }

    /// Rend les points de l'arbre pris ou rendus, avec le personnage suivi a ce moment-la.
    fn replay(&mut self, events: Vec<LogEvent>) -> Vec<(String, String, bool)> {
        let mut placed = Vec::new();
        let mut last_zone: Option<(String, u32, Option<String>)> = None;
        let mut fresh = false;
        for e in events {
            match e {
                LogEvent::LevelUp { name, class, level } => {
                    if self.accept(&name, true) {
                        self.set_character(&name, Some(&class), Some(level));
                    }
                }
                LogEvent::Whois { name, class, level } => {
                    if self.accept(&name, false) {
                        self.set_character(&name, Some(&class), Some(level));
                    }
                }
                LogEvent::Death { name } => {
                    if self.accept(&name, false) {
                        self.set_character(&name, None, None);
                    }
                }
                LogEvent::UnknownCharacterLine | LogEvent::Loaded | LogEvent::Disconnected | LogEvent::Panel | LogEvent::Shop | LogEvent::VirtualKeyboard => {}
                LogEvent::Passive { id, taken } => placed.push((self.character.clone(), id, taken)),
                LogEvent::Login => {
                    self.confirmed = false;
                    fresh = false;
                }
                LogEvent::Zone { level, id } => {
                    // Passage par la toute premiere zone depuis la connexion, sans ligne de personnage depuis.
                    fresh |= !self.confirmed && self.data.first_zone_id() == Some(id.as_str());
                    last_zone = Some((id, level, None));
                }
                LogEvent::SceneName(name) => {
                    if let Some(z) = last_zone.as_mut() {
                        z.2 = Some(name);
                    }
                }
                LogEvent::GameStart => last_zone = None,
            }
        }
        if fresh && !self.confirmed {
            if let Some(first) = self.data.first_zone_id().map(str::to_string) {
                self.detect_new_character(&first);
            }
        }
        if let Some((id, level, scene)) = last_zone {
            self.enter_zone(&id, level);
            if let Some(scene) = scene {
                self.set_scene(scene);
            }
        }
        placed
    }

    fn status(&self) -> LevelStatus {
        match (self.level(), self.zone_level()) {
            (Some(l), Some(z)) if l > z => LevelStatus::Above,
            (Some(l), Some(z)) if l == z => LevelStatus::Equal,
            (Some(_), Some(_)) => LevelStatus::Below,
            _ => LevelStatus::Unknown,
        }
    }

    /// Un point passif par niveau a partir du niveau 2 (les points gagnes par les quetes ne sont pas comptes).
    fn passive(&self) -> Option<PassiveView> {
        let points = &self.active_build()?.passives;
        // Un point par niveau a partir du niveau 2 ; le journal du jeu dit lesquels sont places (build recent),
        // sinon c'est le joueur qui le dit.
        let done = self.passives_done();
        let taken = done.iter().filter(|d| **d).count() as u32;
        // Niveau inconnu : on montre le prochain point a placer.
        let earned = self.level().map_or(taken + 1, |l| l.saturating_sub(1));
        let index = done.iter().position(|d| !d)?;
        let p = &points[index];
        Some(PassiveView {
            number: index as u32 + 1,
            total: points.len() as u32,
            due: earned.saturating_sub(taken),
            name: p.name.clone(),
            kind: p.kind,
            stat: p.stat.clone(),
            next: points.iter().zip(&done).skip(index + 1).filter(|(_, d)| !**d).take(4).map(|(p, _)| p.clone()).collect(),
        })
    }

    fn build_step(&self) -> Option<BuildStepView> {
        let build = self.active_build()?;
        let level = self.level();
        let count = build.steps.len() as u32;
        let done = self.progress.character(&self.character).map_or(0, |c| c.step_done);
        let view = |(i, s): (usize, &crate::data::BuildStep), reached| BuildStepView { level: s.level, skill: s.skill.clone(), detail: s.detail.clone(), reached, index: i as u32 + 1, count, undo: done > 0, skills: build.skills.iter().filter(|g| g.level == s.level).cloned().collect() };
        // Le premier palier pas encore pris, s'il est accessible au niveau du personnage (niveau inconnu : on le montre).
        build.steps.iter().enumerate().find(|(_, s)| s.level > done).filter(|(_, s)| level.is_none_or(|l| s.level <= l)).map(|s| view(s, self.reached_step == Some(s.1.level)))
    }

    pub fn snapshot(&self, now_secs: u64) -> Snapshot {
        // Un nouveau personnage pas encore nomme est affiche avec son niveau, sans nom.
        let character = (!self.character.is_empty() || self.level().is_some()).then(|| {
            let c = self.progress.character(&self.character);
            CharacterView { name: self.character.clone(), class: c.map(|c| c.class.clone()).unwrap_or_default(), level: c.and_then(|c| c.level) }
        });
        let zone = self.zone.as_ref().map(|z| {
            let known = self.data.zone(&z.id);
            let mut names = known.map(|k| k.names.clone()).unwrap_or_default();
            if let Some(scene) = &z.scene {
                names.insert("log".to_string(), scene.clone());
            }
            ZoneView { id: z.id.clone(), act: known.map(|k| k.act), level: self.zone_level(), names, known: known.is_some() }
        });
        Snapshot {
            character,
            zone,
            status: self.status(),
            tips: self.tips(),
            ascend: self.ascend(),
            skills: self.skills(),
            town: self.in_town(),
            checks: self.checks(),
            build_page: self.active_build().and_then(Build::page).map(|u| if u.starts_with("https://poe.ninja/") { "ninja" } else { "guide" }),
            build_step: self.build_step(),
            build_name: self.active_build().map(|b| b.name.clone()),
            passive: self.passive(),
            tree_open: self.tree_open,
            shop: self.shop,
            virtual_keyboards: self.virtual_keyboards,
            advice: self.current_advice(),
            current_chapter: {
                let now = self.story_zone.as_deref().and_then(|id| self.data.content(id)?.chapter.as_ref());
                now.and_then(|c| self.chapters().iter().position(|x| same_story(x, c)))
            },
            story_zone: self.story_zone.clone(),
            chapters: self.chapters(),
            session_seconds: self.session_start.map(|s| now_secs.saturating_sub(s)).unwrap_or(0),
            session_deaths: self.session_deaths,
            zone_deaths: self.deaths_in_zone,
            log_status: self.log_status,
        }
    }
}

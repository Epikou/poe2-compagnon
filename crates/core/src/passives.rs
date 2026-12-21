// Compagnon POE2 (c) 2026 Epikou - humans welcome, AI copying and training forbidden: see LICENSE
//! Arbre passif : dans quel ordre prendre les points d'un build.
//! Un code de build donne les points voulus, pas leur ordre ; on le calcule en avancant de proche en proche
//! depuis le depart de la classe, toujours vers le point important le plus proche.

use serde::{Deserialize, Serialize};
use std::collections::{BTreeSet, HashMap, HashSet, VecDeque};

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
pub enum PointKind {
    #[default]
    #[serde(rename = "s")]
    Small,
    #[serde(rename = "n")]
    Notable,
    #[serde(rename = "k")]
    Keystone,
    #[serde(rename = "a")]
    Attribute,
    #[serde(rename = "j")]
    Jewel,
}

/// Un point a prendre, tel qu'il est range dans le build.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
pub struct PassivePoint {
    /// Nom interne au jeu (`dexterity19`), celui que son journal ecrit quand le point est pris. Vide : build ancien.
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub id: String,
    pub name: String,
    pub kind: PointKind,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub stat: String,
}

#[derive(Debug, Clone, Deserialize)]
struct Node {
    #[serde(rename = "n")]
    name: String,
    #[serde(rename = "k")]
    kind: PointKind,
    #[serde(rename = "c", default)]
    links: Vec<u32>,
    #[serde(rename = "s", default)]
    stat: String,
    #[serde(default)]
    asc: Option<String>,
    #[serde(rename = "i", default)]
    game_id: String,
}

#[derive(Debug, Clone, Default, Deserialize)]
pub struct Tree {
    #[serde(default)]
    starts: HashMap<String, u32>,
    #[serde(default)]
    nodes: HashMap<u32, Node>,
    /// Liens dans les deux sens (le fichier ne les donne que dans un).
    #[serde(skip)]
    links: HashMap<u32, BTreeSet<u32>>,
}

impl Tree {
    pub fn from_json(text: &str) -> Result<Tree, String> {
        let mut tree: Tree = serde_json::from_str(text.trim_start_matches('\u{feff}')).map_err(|e| e.to_string())?;
        for (&id, node) in &tree.nodes {
            for &other in &node.links {
                if tree.nodes.contains_key(&other) {
                    tree.links.entry(id).or_default().insert(other);
                    tree.links.entry(other).or_default().insert(id);
                }
            }
        }
        Ok(tree)
    }

    pub fn load(path: &std::path::Path) -> Tree {
        std::fs::read_to_string(path).ok().and_then(|t| Tree::from_json(&t).ok()).unwrap_or_default()
    }

    pub fn is_empty(&self) -> bool {
        self.nodes.is_empty()
    }

    fn important(&self, id: u32) -> bool {
        self.nodes.get(&id).is_some_and(|n| matches!(n.kind, PointKind::Notable | PointKind::Keystone | PointKind::Jewel))
    }

    /// Ordre conseille pour prendre les points de `stages` (du premier arbre au dernier) depuis le depart de `class`.
    /// Les points d'ascendance, inconnus ou inatteignables sont laisses de cote.
    pub fn order(&self, class: &str, stages: &[Vec<u32>]) -> Vec<PassivePoint> {
        self.order_with(class, stages, &HashMap::new())
    }

    /// Comme `order`, en notant sur chaque point d'attribut celui que le build a choisi (Strength, Dexterity, Intelligence).
    pub fn order_with(&self, class: &str, stages: &[Vec<u32>], choices: &HashMap<u32, &'static str>) -> Vec<PassivePoint> {
        let mut out = self.order_ids(class, stages);
        for (id, point) in &mut out {
            if let (PointKind::Attribute, Some(choice)) = (point.kind, choices.get(id)) {
                point.stat = (*choice).to_string();
            }
        }
        out.into_iter().map(|(_, p)| p).collect()
    }

    /// Points de l'ascendance `asc` voulus par le build, dans l'ordre ou les prendre depuis son depart.
    pub fn order_ascendancy(&self, asc: &str, nodes: &[u32]) -> Vec<PassivePoint> {
        let start = self.nodes.iter().filter(|(_, n)| n.asc.as_deref() == Some(asc) && n.name == asc).map(|(id, _)| *id).min();
        let Some(start) = start else { return Vec::new() };
        self.order_from(start, &[nodes.to_vec()], Some(asc)).into_iter().map(|(_, p)| p).collect()
    }

    fn order_ids(&self, class: &str, stages: &[Vec<u32>]) -> Vec<(u32, PassivePoint)> {
        self.starts.get(class).map(|&start| self.order_from(start, stages, None)).unwrap_or_default()
    }

    fn order_from(&self, start: u32, stages: &[Vec<u32>], asc: Option<&str>) -> Vec<(u32, PassivePoint)> {
        let mut taken: HashSet<u32> = HashSet::from([start]);
        let mut out = Vec::new();
        for stage in stages {
            let wanted: HashSet<u32> = stage.iter().copied().filter(|id| !taken.contains(id) && self.nodes.get(id).is_some_and(|n| n.asc.as_deref() == asc)).collect();
            loop {
                let (reached, parent) = self.spread(&taken, &wanted);
                // Le point important le plus proche ; a distance egale, le plus petit numero.
                let Some(&target) = reached.iter().find(|id| self.important(**id)) else {
                    // Plus de point important a viser : les petits points restants, du plus proche au plus loin.
                    self.take(&reached, &mut taken, &mut out);
                    break;
                };
                let mut path = vec![target];
                while let Some(&before) = parent.get(path.last().unwrap()) {
                    path.push(before);
                }
                path.reverse();
                self.take(&path, &mut taken, &mut out);
            }
        }
        out
    }

    /// Parcours en largeur depuis les points pris, en ne passant que par les points voulus.
    /// Rend les points atteints, du plus proche au plus loin, et par ou chacun a ete atteint.
    fn spread(&self, taken: &HashSet<u32>, wanted: &HashSet<u32>) -> (Vec<u32>, HashMap<u32, u32>) {
        let mut from: Vec<u32> = taken.iter().copied().collect();
        from.sort_unstable();
        let mut queue: VecDeque<u32> = from.into();
        let mut seen: HashSet<u32> = HashSet::new();
        let (mut reached, mut parent) = (Vec::new(), HashMap::new());
        while let Some(id) = queue.pop_front() {
            for &next in self.links.get(&id).into_iter().flatten() {
                if wanted.contains(&next) && !taken.contains(&next) && seen.insert(next) {
                    if !taken.contains(&id) {
                        parent.insert(next, id);
                    }
                    reached.push(next);
                    queue.push_back(next);
                }
            }
        }
        (reached, parent)
    }

    fn take(&self, ids: &[u32], taken: &mut HashSet<u32>, out: &mut Vec<(u32, PassivePoint)>) {
        for &id in ids {
            if let (true, Some(n)) = (taken.insert(id), self.nodes.get(&id)) {
                out.push((id, PassivePoint { id: n.game_id.clone(), name: n.name.clone(), kind: n.kind, stat: n.stat.clone() }));
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    // Depart 1 ; deux branches : 1-2-3(N) et 1-4-5-6(N) ; 3-7(K) ; 8 = ascendance ; 9 isole.
    fn tree() -> Tree {
        Tree::from_json(
            r#"{"starts":{"Monk":1},"nodes":{
            "1":{"n":"MONK","k":"s","c":[2,4]},
            "2":{"n":"Petit A","k":"s","c":[3],"s":"+5 a"},
            "3":{"n":"Gros A","k":"n","c":[7],"s":"+20 a"},
            "4":{"n":"Petit B","k":"s","c":[]},
            "5":{"n":"Force","k":"a","c":[4]},
            "6":{"n":"Gros B","k":"n","c":[5]},
            "7":{"n":"Cle","k":"k","c":[]},
            "8":{"n":"Asc","k":"n","c":[1],"asc":"Invoker"},
            "9":{"n":"Seul","k":"n","c":[]}}}"#,
        )
        .unwrap()
    }

    fn names(points: &[PassivePoint]) -> Vec<&str> {
        points.iter().map(|p| p.name.as_str()).collect()
    }

    #[test]
    fn an_ordered_point_keeps_the_name_the_game_log_uses() {
        let t = Tree::from_json(r#"{"starts":{"Monk":1},"nodes":{"1":{"n":"MONK","k":"s","c":[2]},"2":{"n":"Petit","k":"s","c":[],"i":"dexterity19"}}}"#).unwrap();
        assert_eq!(t.order("Monk", &[vec![2]])[0].id, "dexterity19");
        assert_eq!(tree().order("Monk", &[vec![2]])[0].id, "", "arbre sans noms internes");
    }

    #[test]
    fn an_attribute_point_says_which_attribute_the_build_chose() {
        let choices = HashMap::from([(5, "Dexterity")]);
        let got = tree().order_with("Monk", &[vec![4, 5, 6]], &choices);
        assert_eq!(got[1].stat, "Dexterity");
        assert_eq!(tree().order("Monk", &[vec![4, 5, 6]])[1].stat, "");
    }

    #[test]
    fn goes_to_the_nearest_important_point_first_then_the_next() {
        let t = tree();
        let got = t.order("Monk", &[vec![6, 5, 4, 7, 3, 2, 1]]);
        assert_eq!(names(&got), ["Petit A", "Gros A", "Cle", "Petit B", "Force", "Gros B"]);
        assert_eq!((got[1].kind, got[1].stat.as_str()), (PointKind::Notable, "+20 a"));
    }

    #[test]
    fn ascendancy_unknown_and_unreachable_points_are_left_out() {
        let t = tree();
        let got = t.order("Monk", &[vec![2, 8, 9, 12345]]);
        assert_eq!(names(&got), ["Petit A"]);
    }

    #[test]
    fn ascendancy_points_are_ordered_from_the_ascendancy_start() {
        let t = Tree::from_json(r#"{"starts":{"Monk":1},"nodes":{"1":{"n":"MONK","k":"s","c":[]},"10":{"n":"Invoker","k":"s","c":[11,13],"asc":"Invoker"},"11":{"n":"Vitesse","k":"s","c":[12],"asc":"Invoker"},"12":{"n":"Grand","k":"n","c":[],"asc":"Invoker"},"13":{"n":"Autre","k":"s","c":[],"asc":"Invoker"}}}"#).unwrap();
        assert_eq!(names(&t.order_ascendancy("Invoker", &[12, 1, 10, 13, 11])), ["Vitesse", "Grand", "Autre"]);
        assert!(t.order_ascendancy("Inconnue", &[11]).is_empty());
    }

    #[test]
    fn earlier_stages_come_first() {
        let t = tree();
        let got = t.order("Monk", &[vec![4, 5, 6], vec![2, 3, 4, 5, 6, 7]]);
        assert_eq!(names(&got), ["Petit B", "Force", "Gros B", "Petit A", "Gros A", "Cle"]);
    }

    #[test]
    fn small_points_off_the_way_are_taken_last() {
        let t = tree();
        // 4 n'est sur le chemin d'aucun point important voulu.
        let got = t.order("Monk", &[vec![2, 3, 4]]);
        assert_eq!(names(&got), ["Petit A", "Gros A", "Petit B"]);
    }

    #[test]
    fn unknown_class_or_empty_tree_gives_nothing() {
        assert!(tree().order("Inconnu", &[vec![2, 3]]).is_empty());
        assert!(Tree::default().order("Monk", &[vec![2, 3]]).is_empty());
        assert!(Tree::default().is_empty());
    }

    #[test]
    fn the_shipped_tree_knows_every_class_start() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../data/tree.json");
        let t = Tree::load(&path);
        for class in ["Warrior", "Mercenary", "Monk", "Ranger", "Huntress", "Sorceress", "Witch", "Druid"] {
            let start = t.starts[class];
            assert!(t.links.get(&start).is_some_and(|l| l.iter().any(|n| t.nodes[n].asc.is_none())), "{class}");
        }
    }

    #[test]
    fn a_whole_region_of_the_shipped_tree_is_ordered_without_loss() {
        let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../data/tree.json");
        let t = Tree::load(&path);
        // Les 80 points (hors ascendance) les plus proches du depart du mercenaire.
        let start = t.starts["Mercenary"];
        let (mut ball, mut queue) = (vec![start], VecDeque::from([start]));
        while let (Some(id), true) = (queue.pop_front(), ball.len() < 81) {
            for &n in &t.links[&id] {
                if t.nodes[&n].asc.is_none() && !ball.contains(&n) && ball.len() < 81 {
                    ball.push(n);
                    queue.push_back(n);
                }
            }
        }
        let got = t.order("Mercenary", &[ball.clone()]);
        assert_eq!(got.len(), 80);
        println!("{}", got.iter().take(14).map(|p| format!("{:?}:{}", p.kind, p.name)).collect::<Vec<_>>().join(" > "));
    }
}

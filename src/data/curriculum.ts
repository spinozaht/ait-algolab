/**
 * Parcours d'apprentissage progressif : 3 niveaux, 23 modules.
 * L'élève est supposé ne rien connaître à l'informatique.
 * Tous les exemples de code sont exécutés par les tests (tests/content.test.ts).
 */
import { P } from './exercises';

export interface LessonSection {
  title: string;
  /** texte en mini-markdown : paragraphes, listes « - » et « 1. », **gras**, `code` */
  body: string;
  code?: string;
  /** valeurs à saisir pour tester l'exemple */
  inputs?: (string | number)[];
}

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface Lesson {
  id: string;
  level: 1 | 2 | 3;
  module: number;
  title: string;
  summary: string;
  objectives: string[];
  sections: LessonSection[];
  quiz: QuizQuestion[];
}

export const LEVELS = [
  { level: 1 as const, title: 'Niveau 1 — Découverte de l’algorithmique', description: 'Les bases : instructions, variables, affectation, entrées, sorties et calculs.' },
  { level: 2 as const, title: 'Niveau 2 — Logique algorithmique', description: 'Prendre des décisions et répéter des instructions.' },
  { level: 3 as const, title: 'Niveau 3 — Résolution de problèmes', description: 'Compteurs, accumulateurs, tableaux et projets concrets.' },
];

export const LESSONS: Lesson[] = [
  // ======================= NIVEAU 1 =======================
  {
    id: 'n1-algorithme',
    level: 1,
    module: 1,
    title: 'Qu’est-ce qu’un algorithme ?',
    summary: 'Découvrir qu’un algorithme est une suite d’instructions précises pour résoudre un problème.',
    objectives: ['Définir simplement un algorithme', 'Reconnaître des algorithmes dans la vie quotidienne', 'Comprendre l’importance de l’ordre des instructions'],
    sections: [
      {
        title: 'Une définition simple',
        body: 'Un **algorithme** est une suite d’instructions précises, écrites dans un ordre donné, qui permet de résoudre un problème ou d’accomplir une tâche.\n\nUn ordinateur ne réfléchit pas tout seul : il exécute exactement ce qu’on lui demande, ni plus ni moins. Écrire un algorithme, c’est donc expliquer très clairement à l’ordinateur ce qu’il doit faire, étape par étape.',
      },
      {
        title: 'Des algorithmes dans la vie de tous les jours',
        body: 'Tu utilises déjà des algorithmes sans le savoir. Par exemple, pour préparer du **chocolat chaud** :\n\n1. Faire chauffer le lait.\n2. Ajouter le chocolat râpé.\n3. Ajouter le sucre et la cannelle.\n4. Remuer.\n5. Servir.\n\nD’autres exemples : une recette de cuisine, l’itinéraire pour aller à l’école, les étapes pour recharger un téléphone ou pour envoyer un message.',
      },
      {
        title: 'L’ordre des instructions compte',
        body: 'Si on sert le chocolat **avant** de le chauffer, le résultat n’est pas celui qu’on attend ! L’ordinateur exécute les instructions **de haut en bas, une par une**. Changer l’ordre change le résultat.\n\nVoici un tout premier programme. Clique sur « Essayer dans le simulateur », puis sur **Exécuter** : les trois messages s’affichent dans l’ordre où ils sont écrits.',
        code: P('PremierProgramme', [], ['Afficher("1. Faire chauffer le lait");', 'Afficher("2. Ajouter le chocolat");', 'Afficher("3. Servir");']),
      },
      {
        title: 'Le problème et sa solution',
        body: 'Il faut bien distinguer :\n\n- le **problème** : ce qu’on veut obtenir (par exemple « connaître le prix total de mes achats ») ;\n- la **solution** : la méthode pour y arriver (« multiplier le prix de chaque article par sa quantité, puis additionner »).\n\nL’algorithme est l’écriture précise de cette solution. Avant d’écrire du code, prends toujours le temps de comprendre le problème.',
      },
    ],
    quiz: [
      { q: 'Qu’est-ce qu’un algorithme ?', options: ['Un ordinateur très puissant', 'Une suite d’instructions précises pour résoudre un problème', 'Un langage étranger'], answer: 1, explain: 'Un algorithme est une méthode écrite étape par étape. Il peut être exécuté par un humain ou par un ordinateur.' },
      { q: 'Dans quel ordre l’ordinateur exécute-t-il les instructions ?', options: ['Au hasard', 'De bas en haut', 'De haut en bas, une par une'], answer: 2, explain: 'Les instructions sont exécutées dans l’ordre où elles sont écrites, de haut en bas.' },
    ],
  },
  {
    id: 'n1-structure',
    level: 1,
    module: 2,
    title: 'Structure d’un algorithme',
    summary: 'Connaître les parties d’un algorithme : Algorithme, Variables, Début, Fin, le point-virgule, l’indentation et les commentaires.',
    objectives: ['Écrire le squelette d’un algorithme', 'Terminer chaque instruction par un point-virgule', 'Utiliser l’indentation et les commentaires'],
    sections: [
      {
        title: 'Le squelette d’un algorithme',
        body: 'Tout algorithme suit la même structure :\n\n- **Algorithme** suivi du nom du programme (sans espace, par exemple `CalculSomme`) ;\n- **Variables** : la liste des cases mémoire dont on aura besoin ;\n- **Début** : le début des instructions ;\n- **Fin** : la fin du programme.\n\nLes instructions sont toujours placées entre Début et Fin.',
        code: 'Algorithme Salutation\n\nVariables\n    // aucune variable pour le moment\n\nDébut\n    Afficher("Bonjour Haïti !");\nFin',
      },
      {
        title: 'Le point-virgule',
        body: 'Chaque **instruction simple** et chaque **déclaration** se termine par un point-virgule `;`. Il indique à l’ordinateur où s’arrête l’instruction.\n\nLes mots-clés de structure (Algorithme, Variables, Début, Fin, Si, Alors, FinSi…) **n’ont pas** besoin de point-virgule.\n\nSi tu oublies un point-virgule, le simulateur te le signale avec le numéro de la ligne.',
      },
      {
        title: 'L’indentation',
        body: 'L’**indentation** consiste à décaler les instructions vers la droite (avec des espaces ou la touche Tab). Elle ne change rien pour l’ordinateur, mais rend le programme beaucoup plus facile à lire pour les humains. Les instructions entre Début et Fin sont décalées de quatre espaces.',
      },
      {
        title: 'Les commentaires',
        body: 'Un **commentaire** est un texte destiné aux humains : l’ordinateur l’ignore complètement. Il sert à expliquer ce que fait le programme. Il existe trois formes :\n\n- `// commentaire` sur une ligne entière ;\n- `a ← 2; // commentaire` à la fin d’une ligne ;\n- `/* … */` pour un commentaire sur plusieurs lignes.\n\nLes commentaires n’ont pas besoin de point-virgule.',
        code: 'Algorithme Commentaires\n\nDébut\n    // Ce programme montre les trois formes de commentaires\n    Afficher("Bonjour"); // commentaire en fin de ligne\n    /*\n        Commentaire\n        sur plusieurs lignes\n    */\n    Afficher("Au revoir");\nFin',
      },
      {
        title: 'Majuscules et minuscules',
        body: 'Les mots-clés ne sont pas sensibles à la casse : `Début`, `début` et `DEBUT` sont équivalents. Le simulateur accepte aussi les mots-clés écrits sans accent (`Debut`, `Ecrire`).',
      },
    ],
    quiz: [
      { q: 'Où place-t-on les instructions du programme ?', options: ['Avant le mot Algorithme', 'Dans la section Variables', 'Entre Début et Fin'], answer: 2, explain: 'Les instructions sont toujours placées entre Début et Fin.' },
      { q: 'Quelle ligne est correcte ?', options: ['Afficher("Bonjour")', 'Afficher("Bonjour");', 'Début;'], answer: 1, explain: 'Une instruction simple se termine par un point-virgule. Début est un mot-clé de structure : pas de point-virgule.' },
      { q: 'Que fait l’ordinateur avec un commentaire ?', options: ['Il l’affiche', 'Il l’ignore', 'Il provoque une erreur'], answer: 1, explain: 'Les commentaires sont ignorés à l’exécution : ils servent seulement aux lecteurs du programme.' },
    ],
  },
  {
    id: 'n1-variables',
    level: 1,
    module: 3,
    title: 'Les variables',
    summary: 'Comprendre la mémoire de l’ordinateur, nommer et déclarer des variables de type entier et réel.',
    objectives: ['Comprendre la notion de mémoire', 'Choisir un bon nom de variable', 'Déclarer des variables de type entier et réel'],
    sections: [
      {
        title: 'La mémoire de l’ordinateur',
        body: 'Pour faire des calculs, l’ordinateur doit **retenir des valeurs**. Il les range dans sa **mémoire**, que l’on peut imaginer comme une grande armoire avec des **cases**.\n\nUne **variable** est une case de la mémoire qui possède :\n\n- un **nom** (pour la retrouver) ;\n- un **type** (ce qu’elle peut contenir) ;\n- une **valeur** (son contenu actuel).',
      },
      {
        title: 'Bien nommer une variable',
        body: 'Le nom d’une variable :\n\n- commence par une lettre ;\n- ne contient ni espace ni symbole (on peut utiliser `_`) ;\n- doit être **parlant** : `prix`, `quantite`, `moyenne` sont meilleurs que `x`, `y`, `z`.\n\nPour un nom en plusieurs mots, on peut écrire `prixTotal` ou `prix_total`.',
      },
      {
        title: 'Les types entier et réel',
        body: '- Le type **entier** contient des nombres sans partie décimale : positifs, négatifs ou nuls (`12`, `-4`, `0`). Exemples : un âge, un nombre d’élèves.\n- Le type **réel** contient des nombres qui peuvent avoir une partie décimale (`5.5`, `13.75`, `-0.2`). Exemples : un prix, une moyenne, une taille.\n\nEn pseudo-code, on écrit la partie décimale avec un **point** : `5.5`.',
      },
      {
        title: 'Déclarer des variables',
        body: 'On déclare les variables dans la section **Variables**, avant Début, sous la forme `nom : type;`. Plusieurs variables du même type peuvent être déclarées sur une même ligne, séparées par des virgules.\n\nUne variable doit **toujours être déclarée avant d’être utilisée**. Exécute cet exemple pas à pas et observe la mémoire : les variables existent dès le départ, mais elles sont **non initialisées** (elles n’ont pas encore de valeur).',
        code: P('Declarations', ['age : entier;', 'prix, moyenne : réel;', 'a, b, somme : entier;'], ['age ← 15;', 'prix ← 125.50;', 'Afficher("Âge : ", age);']),
      },
      {
        title: 'Initialiser une variable',
        body: '**Initialiser** une variable, c’est lui donner sa première valeur. Tant qu’une variable n’est pas initialisée, on ne peut pas l’utiliser dans un calcul : le simulateur affiche alors une erreur « variable non initialisée ».',
      },
    ],
    quiz: [
      { q: 'Quel type choisir pour le nombre d’élèves d’une classe ?', options: ['entier', 'réel'], answer: 0, explain: 'On compte des élèves : il n’y a pas de partie décimale. Le type entier convient.' },
      { q: 'Quelle déclaration est correcte ?', options: ['entier : a;', 'a : entier;', 'a = entier;'], answer: 1, explain: 'On écrit d’abord le nom, puis deux-points, puis le type, et on termine par un point-virgule.' },
      { q: 'Lequel de ces noms de variable est valide ?', options: ['prix total', '2prix', 'prixTotal'], answer: 2, explain: 'Un nom ne contient pas d’espace et commence par une lettre.' },
    ],
  },
  {
    id: 'n1-affectation',
    level: 1,
    module: 4,
    title: 'L’affectation',
    summary: 'Ranger une valeur dans une variable avec la flèche ←, la modifier et la copier.',
    objectives: ['Utiliser la flèche ←', 'Modifier une valeur', 'Copier une variable dans une autre', 'Distinguer affectation et égalité'],
    sections: [
      {
        title: 'La flèche ←',
        body: 'L’**affectation** range une valeur dans une variable. Elle s’écrit avec la flèche `←` : `a ← 2;` se lit « **a reçoit 2** ».\n\nLa flèche montre le sens du rangement : la valeur de **droite** va dans la variable de **gauche**. Dans le simulateur, utilise le grand bouton orange ← ou le raccourci **Alt + A**. Tu peux aussi taper `<-` : il est transformé automatiquement en ←.',
        code: P('Affectation', ['a : entier;', 'b : réel;'], ['a ← 2;', 'b ← 5.5;', 'Afficher(a);', 'Afficher(b);']),
      },
      {
        title: 'Modifier une valeur',
        body: 'Une variable ne contient qu’**une seule valeur à la fois**. Une nouvelle affectation **remplace** l’ancienne valeur, qui est perdue.\n\nOn peut aussi calculer la nouvelle valeur à partir de l’ancienne : `a ← a + 1;`. L’ordinateur calcule d’abord la partie droite (avec l’ancienne valeur de a), puis range le résultat dans a.',
        code: P('Modification', ['a : entier;'], ['a ← 5;', 'a ← a + 3;', 'Afficher(a);']),
      },
      {
        title: 'Copier une variable',
        body: '`b ← a;` copie la **valeur** de a dans b. Les deux variables restent indépendantes : si a change ensuite, b ne change pas.\n\nExécute cet exemple **pas à pas** et observe la mémoire : à la fin, a vaut 10 mais b vaut toujours 5.',
        code: P('Copie', ['a, b : entier;'], ['a ← 2;', 'b ← a + 3;', 'a ← 10;', 'Afficher("a = ", a);', 'Afficher("b = ", b);']),
      },
      {
        title: 'Affectation et égalité',
        body: 'En mathématiques, `a = 5` est une égalité. En algorithmique, le symbole `=` sert **uniquement à comparer** (par exemple dans une condition). Pour affecter, on utilise **toujours** la flèche ←.\n\nÉcrire `a = 5;` provoque une erreur dans le simulateur.',
      },
    ],
    quiz: [
      { q: 'Comment se lit a ← 7; ?', options: ['a est égal à 7', 'a reçoit 7', '7 reçoit a'], answer: 1, explain: 'La flèche indique que la valeur 7 est rangée dans la variable a.' },
      { q: 'a ← 4; puis a ← a * 2; Que vaut a ?', options: ['4', '8', '2'], answer: 1, explain: 'L’ordinateur calcule a * 2 avec l’ancienne valeur (4 * 2 = 8), puis range 8 dans a.' },
      { q: 'a ← 1; b ← a; a ← 9; Que vaut b ?', options: ['1', '9', '10'], answer: 0, explain: 'b a reçu une copie de la valeur de a (1). Modifier a ensuite ne change pas b.' },
    ],
  },
  {
    id: 'n1-sorties',
    level: 1,
    module: 5,
    title: 'Les sorties : Afficher et Écrire',
    summary: 'Afficher du texte, des nombres et des variables dans la console.',
    objectives: ['Afficher un texte', 'Afficher un nombre ou une variable', 'Afficher plusieurs éléments'],
    sections: [
      {
        title: 'Afficher un texte',
        body: '`Afficher()` et `Écrire()` sont deux instructions **équivalentes** : elles écrivent une ligne dans la console. Un texte (on dit aussi une **chaîne de caractères**) est placé entre **guillemets**.',
        code: P('Textes', [], ['Afficher("Bonjour !");', 'Écrire("Bienvenue dans AIT AlgoLab.");']),
      },
      {
        title: 'Afficher un nombre ou une variable',
        body: 'Sans guillemets, on peut afficher un nombre, une variable ou même un calcul :\n\n- `Afficher(25);` affiche 25 ;\n- `Afficher(a);` affiche la **valeur** de la variable a ;\n- `Afficher("a");` affiche la **lettre** a !\n- `Afficher(a * 2);` affiche le résultat du calcul.',
        code: P('Valeurs', ['a : entier;'], ['a ← 12;', 'Afficher(25);', 'Afficher(a);', 'Afficher("a");', 'Afficher(a * 2);']),
      },
      {
        title: 'Afficher plusieurs éléments',
        body: 'On peut afficher plusieurs éléments à la suite, en les séparant par des **virgules**. Pense à mettre des espaces dans les textes pour que le résultat soit lisible.',
        code: P('Plusieurs', ['prix : réel;', 'quantite : entier;'], ['prix ← 75;', 'quantite ← 3;', 'Afficher("Prix : ", prix, " HTG");', 'Afficher("Total : ", prix * quantite, " HTG pour ", quantite, " articles");']),
      },
    ],
    quiz: [
      { q: 'a vaut 5. Qu’affiche Afficher("a"); ?', options: ['5', 'a', 'Une erreur'], answer: 1, explain: 'Entre guillemets, a est un simple texte : c’est la lettre a qui est affichée.' },
      { q: 'Comment afficher « Total : » suivi de la valeur de t ?', options: ['Afficher("Total : " t);', 'Afficher("Total : ", t);', 'Afficher(Total : t);'], answer: 1, explain: 'Les éléments à afficher sont séparés par des virgules.' },
    ],
  },
  {
    id: 'n1-entrees',
    level: 1,
    module: 6,
    title: 'Les entrées : Lire',
    summary: 'Demander une valeur à l’utilisateur et la ranger dans une variable.',
    objectives: ['Utiliser Lire()', 'Guider l’utilisateur avec un message', 'Comprendre la vérification des types'],
    sections: [
      {
        title: 'L’instruction Lire',
        body: '`Lire(a);` **met le programme en pause**, attend que l’utilisateur tape une valeur au clavier, puis range cette valeur dans la variable a.\n\nDans le simulateur, un champ de saisie apparaît dans la console. Tape ta réponse puis appuie sur Entrée.',
        code: P('Saisie', ['age : entier;'], ['Écrire("Quel âge as-tu ?");', 'Lire(age);', 'Afficher("Dans 5 ans, tu auras ", age + 5, " ans.");']),
        inputs: [15],
      },
      {
        title: 'Toujours guider l’utilisateur',
        body: 'Avant chaque `Lire()`, affiche un message qui explique ce qu’il faut taper. Sans message, l’utilisateur voit un programme en pause sans savoir quoi faire.',
      },
      {
        title: 'La vérification des types',
        body: 'Lire vérifie que la valeur tapée correspond au **type** de la variable :\n\n- une variable **entier** refuse `12.5` ou `bonjour` ;\n- une variable **réel** accepte `12`, `12.5` ou `12,5`.\n\nSi la saisie est incorrecte, le simulateur l’explique et redemande la valeur.',
        code: P('DeuxNombres', ['a, b : réel;'], ['Écrire("Premier nombre :");', 'Lire(a);', 'Écrire("Deuxième nombre :");', 'Lire(b);', 'Afficher("Produit : ", a * b);']),
        inputs: [2.5, 4],
      },
    ],
    quiz: [
      { q: 'Que fait Lire(n); ?', options: ['Affiche n', 'Attend une saisie et la range dans n', 'Efface n'], answer: 1, explain: 'Lire suspend le programme jusqu’à ce que l’utilisateur saisisse une valeur.' },
      { q: 'n est un entier. L’utilisateur tape 3.7. Que se passe-t-il ?', options: ['n reçoit 3', 'n reçoit 4', 'La saisie est refusée et redemandée'], answer: 2, explain: 'Un entier ne peut pas contenir 3.7 : la saisie est refusée.' },
    ],
  },
  {
    id: 'n1-arithmetique',
    level: 1,
    module: 7,
    title: 'Les opérations arithmétiques',
    summary: 'Additionner, soustraire, multiplier, diviser, utiliser DIV et MOD et respecter les priorités.',
    objectives: ['Utiliser + - * /', 'Utiliser DIV et MOD', 'Respecter les priorités et les parenthèses'],
    sections: [
      {
        title: 'Les quatre opérations',
        body: '- `+` addition, `-` soustraction ;\n- `*` multiplication (et non ×) ;\n- `/` division : le résultat est **toujours un réel** (7 / 2 = 3.5).\n\nComme `/` donne un réel, son résultat ne peut pas être rangé dans une variable entière.',
        code: P('Operations', ['a, b : entier;', 'q : réel;'], ['a ← 7;', 'b ← 2;', 'Afficher(a + b);', 'Afficher(a - b);', 'Afficher(a * b);', 'q ← a / b;', 'Afficher(q);']),
      },
      {
        title: 'DIV et MOD',
        body: 'Pour les nombres entiers, on dispose de deux opérateurs très utiles :\n\n- `DIV` donne le **quotient entier** : `17 DIV 5` vaut 3 ;\n- `MOD` donne le **reste** de la division : `17 MOD 5` vaut 2 (car 17 = 3 × 5 + 2).\n\nMOD sert par exemple à savoir si un nombre est pair (`n MOD 2 = 0`).',
        code: P('DivMod', ['total, paquets, reste : entier;'], ['total ← 17;', 'paquets ← total DIV 5;', 'reste ← total MOD 5;', 'Afficher(paquets, " paquets de 5 et il reste ", reste);']),
      },
      {
        title: 'Les priorités',
        body: 'Comme en mathématiques, `*`, `/`, `DIV` et `MOD` sont calculés **avant** `+` et `-`. Les **parenthèses** permettent de changer cet ordre.\n\n- `2 + 3 * 4` vaut 14 ;\n- `(2 + 3) * 4` vaut 20.\n\nEn mode pas à pas, le simulateur montre chaque opération intermédiaire.',
        code: P('Priorites', ['x, y : entier;'], ['x ← 2 + 3 * 4;', 'y ← (2 + 3) * 4;', 'Afficher("x = ", x, " et y = ", y);']),
      },
    ],
    quiz: [
      { q: 'Combien vaut 2 + 3 * 4 ?', options: ['20', '14', '24'], answer: 1, explain: 'La multiplication est prioritaire : 3 * 4 = 12, puis 2 + 12 = 14.' },
      { q: 'Combien vaut 23 MOD 5 ?', options: ['4', '3', '4.6'], answer: 1, explain: '23 = 4 × 5 + 3 : le reste est 3.' },
      { q: 'Combien vaut 23 DIV 5 ?', options: ['4', '3', '4.6'], answer: 0, explain: 'Le quotient entier de 23 par 5 est 4.' },
    ],
  },
  {
    id: 'n1-trois-phases',
    level: 1,
    module: 8,
    title: 'Les trois phases d’un algorithme',
    summary: 'Organiser un algorithme en entrée, traitement et sortie.',
    objectives: ['Identifier les données d’entrée', 'Écrire le traitement', 'Présenter le résultat'],
    sections: [
      {
        title: 'Entrée, traitement, sortie',
        body: 'La plupart des algorithmes suivent trois phases :\n\n1. **Entrée** : on récupère les données (avec `Lire`).\n2. **Traitement** : on fait les calculs (avec `←`).\n3. **Sortie** : on affiche le résultat (avec `Afficher`).\n\nLes commentaires aident à repérer ces trois phases.',
        code: 'Algorithme CalculSomme\n\nVariables\n    a, b, somme : entier;\n\nDébut\n    // Saisie des données\n    Écrire("Entrez le premier nombre :");\n    Lire(a);\n\n    Écrire("Entrez le deuxième nombre :");\n    Lire(b);\n\n    // Traitement\n    somme ← a + b;\n\n    // Affichage\n    Afficher(somme);\nFin',
        inputs: [3, 4],
      },
      {
        title: 'Méthode pour résoudre un problème',
        body: 'Avant d’écrire le code, réponds à trois questions :\n\n- Quelles données faut-il **demander** ? (les entrées)\n- Quel **calcul** faut-il faire ? (le traitement)\n- Que faut-il **afficher** ? (la sortie)\n\nChaque donnée et chaque résultat devient une variable.',
      },
      {
        title: 'Exemple : prix total en gourdes',
        body: 'Problème : une marchande veut connaître le prix total de plusieurs sacs de riz.\n\n- Entrées : le prix d’un sac et le nombre de sacs.\n- Traitement : total ← prix × nombre.\n- Sortie : le total.',
        code: P('PrixRiz', ['prix, total : réel;', 'nombre : entier;'], ['// Entrée', 'Écrire("Prix d’un sac (HTG) :");', 'Lire(prix);', 'Écrire("Nombre de sacs :");', 'Lire(nombre);', '// Traitement', 'total ← prix * nombre;', '// Sortie', 'Afficher("Total : ", total, " HTG");']),
        inputs: [2500, 3],
      },
    ],
    quiz: [
      { q: 'Dans quelle phase utilise-t-on Lire() ?', options: ['Entrée', 'Traitement', 'Sortie'], answer: 0, explain: 'Lire récupère les données : c’est la phase d’entrée.' },
      { q: 'somme ← a + b; appartient à quelle phase ?', options: ['Entrée', 'Traitement', 'Sortie'], answer: 1, explain: 'C’est un calcul : la phase de traitement.' },
    ],
  },

  // ======================= NIVEAU 2 =======================
  {
    id: 'n2-comparaisons',
    level: 2,
    module: 1,
    title: 'Les comparaisons',
    summary: 'Comparer des valeurs avec =, ≠, <, >, ≤ et ≥ et obtenir VRAI ou FAUX.',
    objectives: ['Connaître les opérateurs de comparaison', 'Comprendre qu’une comparaison donne VRAI ou FAUX'],
    sections: [
      {
        title: 'Les opérateurs de comparaison',
        body: '- `=` égal à, `≠` différent de ;\n- `<` inférieur à, `>` supérieur à ;\n- `≤` inférieur ou égal, `≥` supérieur ou égal.\n\nLes symboles ≤, ≥ et ≠ sont dans la barre de raccourcis. On peut aussi écrire `<=`, `>=` et `<>`.',
      },
      {
        title: 'VRAI ou FAUX',
        body: 'Une comparaison donne toujours un résultat **VRAI** ou **FAUX**. C’est ce résultat qui permettra à l’ordinateur de prendre des décisions.',
        code: P('Comparaisons', ['a : entier;'], ['a ← 12;', 'Afficher("a > 10 : ", a > 10);', 'Afficher("a = 5 : ", a = 5);', 'Afficher("a ≠ 5 : ", a ≠ 5);', 'Afficher("a ≤ 12 : ", a ≤ 12);']),
      },
    ],
    quiz: [
      { q: 'a vaut 7. Que vaut a ≥ 7 ?', options: ['VRAI', 'FAUX'], answer: 0, explain: '7 est bien supérieur ou égal à 7.' },
      { q: 'À quoi sert le symbole = en algorithmique ?', options: ['À affecter une valeur', 'À comparer deux valeurs'], answer: 1, explain: '= compare ; ← affecte.' },
    ],
  },
  {
    id: 'n2-si',
    level: 2,
    module: 2,
    title: 'Les conditions simples',
    summary: 'Exécuter des instructions seulement si une condition est vraie.',
    objectives: ['Écrire Si … Alors … FinSi', 'Comprendre quand le bloc est exécuté'],
    sections: [
      {
        title: 'Si … Alors … FinSi',
        body: 'La structure `Si condition Alors … FinSi` exécute les instructions du bloc **seulement si la condition est VRAIE**. Sinon, l’ordinateur saute directement après `FinSi`.\n\nLes mots Si, Alors et FinSi n’ont pas de point-virgule. Les instructions du bloc sont indentées.',
        code: P('Alerte', ['temperature : entier;'], ['Écrire("Température :");', 'Lire(temperature);', 'Si temperature > 35 Alors', '    Afficher("Attention : forte chaleur, bois de l’eau !");', 'FinSi', 'Afficher("Bonne journée");']),
        inputs: [38],
      },
    ],
    quiz: [
      { q: 'Si la condition est FAUSSE et qu’il n’y a pas de Sinon…', options: ['Le programme s’arrête', 'On continue après FinSi', 'Une erreur se produit'], answer: 1, explain: 'Le bloc est simplement sauté.' },
    ],
  },
  {
    id: 'n2-si-sinon',
    level: 2,
    module: 3,
    title: 'Si … Alors … Sinon',
    summary: 'Choisir entre deux possibilités.',
    objectives: ['Écrire une alternative avec Sinon', 'Tester les cas limites'],
    sections: [
      {
        title: 'Deux chemins possibles',
        body: 'Avec `Sinon`, on indique ce qu’il faut faire quand la condition est FAUSSE. Un seul des deux blocs est exécuté.',
        code: P('Resultat', ['moyenne : réel;'], ['Lire(moyenne);', 'Si moyenne ≥ 10 Alors', '    Afficher("Admis");', 'Sinon', '    Afficher("Non admis");', 'FinSi']),
        inputs: [12],
      },
      {
        title: 'Tester les cas limites',
        body: 'Pense toujours à tester la **valeur limite** : avec une moyenne de exactement 10, l’élève est-il admis ? Ici oui, grâce à ≥. Avec >, il serait refusé.',
      },
    ],
    quiz: [
      { q: 'Combien de blocs sont exécutés dans un Si … Sinon ?', options: ['Les deux', 'Un seul', 'Aucun'], answer: 1, explain: 'Soit le bloc Alors, soit le bloc Sinon, jamais les deux.' },
    ],
  },
  {
    id: 'n2-imbriquees',
    level: 2,
    module: 4,
    title: 'Les conditions imbriquées',
    summary: 'Gérer plus de deux cas avec SinonSi ou des Si imbriqués.',
    objectives: ['Utiliser SinonSi', 'Imbriquer des conditions'],
    sections: [
      {
        title: 'Plusieurs cas : SinonSi',
        body: 'Quand il y a plus de deux possibilités, on enchaîne les tests avec `SinonSi`. Les conditions sont testées dans l’ordre ; dès qu’une est vraie, son bloc est exécuté et on saute après FinSi.',
        code: P('Signe', ['n : entier;'], ['Lire(n);', 'Si n > 0 Alors', '    Afficher("positif");', 'SinonSi n < 0 Alors', '    Afficher("négatif");', 'Sinon', '    Afficher("nul");', 'FinSi']),
        inputs: [0],
      },
      {
        title: 'Des Si dans des Si',
        body: 'On peut aussi placer un Si à l’intérieur d’un autre. Chaque Si doit avoir son propre FinSi. L’indentation aide à voir quel FinSi ferme quel Si.',
        code: P('Prix', ['age : entier;', 'etudiant : entier;'], ['Lire(age);', 'Lire(etudiant);', 'Si age < 18 Alors', '    Afficher("Tarif enfant : 50 HTG");', 'Sinon', '    Si etudiant = 1 Alors', '        Afficher("Tarif étudiant : 75 HTG");', '    Sinon', '        Afficher("Tarif normal : 100 HTG");', '    FinSi', 'FinSi']),
        inputs: [20, 1],
      },
    ],
    quiz: [
      { q: 'Combien de FinSi faut-il pour deux Si imbriqués ?', options: ['1', '2', '0'], answer: 1, explain: 'Chaque Si ouvert doit être fermé par son propre FinSi.' },
    ],
  },
  {
    id: 'n2-logiques',
    level: 2,
    module: 5,
    title: 'Les opérateurs logiques',
    summary: 'Combiner des conditions avec ET, OU et NON.',
    objectives: ['Utiliser ET, OU, NON', 'Écrire un test d’intervalle'],
    sections: [
      {
        title: 'ET, OU, NON',
        body: '- `c1 ET c2` est VRAI seulement si **les deux** conditions sont vraies ;\n- `c1 OU c2` est VRAI si **au moins une** condition est vraie ;\n- `NON c` inverse la condition.\n\nPour tester un intervalle, on écrit `note ≥ 0 ET note ≤ 20` (on ne peut pas écrire 0 ≤ note ≤ 20).',
        code: P('Logique', ['note : réel;', 'jour : entier;'], ['note ← 14;', 'jour ← 7;', 'Afficher(note ≥ 0 ET note ≤ 20);', 'Afficher(jour = 6 OU jour = 7);', 'Afficher(NON (note < 10));']),
      },
    ],
    quiz: [
      { q: 'VRAI ET FAUX vaut…', options: ['VRAI', 'FAUX'], answer: 1, explain: 'ET exige que les deux soient vraies.' },
      { q: 'VRAI OU FAUX vaut…', options: ['VRAI', 'FAUX'], answer: 0, explain: 'OU exige qu’au moins une soit vraie.' },
    ],
  },
  {
    id: 'n2-pour',
    level: 2,
    module: 6,
    title: 'La boucle Pour',
    summary: 'Répéter des instructions un nombre de fois connu à l’avance.',
    objectives: ['Écrire une boucle Pour', 'Utiliser le compteur dans le corps de la boucle', 'Utiliser un pas'],
    sections: [
      {
        title: 'Répéter avec un compteur',
        body: '`Pour i ← 1 À 10 Faire … FinPour` répète le corps de la boucle en donnant successivement à `i` les valeurs 1, 2, 3, …, 10. Le compteur `i` doit être déclaré de type **entier**.\n\nExécute l’exemple pas à pas et observe le compteur dans la mémoire.',
        code: P('Compter', ['i : entier;'], ['Pour i ← 1 À 5 Faire', '    Afficher("Tour numéro ", i);', 'FinPour']),
      },
      {
        title: 'Le pas',
        body: 'Par défaut, le compteur augmente de 1. Avec `Pas`, on peut choisir une autre valeur, même négative pour compter à rebours.',
        code: P('Pairs', ['i : entier;'], ['Pour i ← 0 À 10 Pas 2 Faire', '    Afficher(i);', 'FinPour']),
      },
    ],
    quiz: [
      { q: 'Combien de fois s’exécute Pour i ← 3 À 7 ?', options: ['4', '5', '7'], answer: 1, explain: 'i prend les valeurs 3, 4, 5, 6 et 7 : cinq tours.' },
    ],
  },
  {
    id: 'n2-tantque',
    level: 2,
    module: 7,
    title: 'La boucle TantQue',
    summary: 'Répéter tant qu’une condition est vraie.',
    objectives: ['Écrire une boucle TantQue', 'Éviter les boucles infinies'],
    sections: [
      {
        title: 'Répéter tant que…',
        body: '`TantQue condition Faire … FinTantQue` vérifie la condition **avant chaque tour**. Si elle est fausse dès le départ, le corps n’est jamais exécuté.',
        code: P('Doubler', ['n : entier;'], ['n ← 1;', 'TantQue n ≤ 100 Faire', '    Afficher(n);', '    n ← n * 2;', 'FinTantQue']),
      },
      {
        title: 'Attention aux boucles infinies',
        body: 'Le corps de la boucle doit **modifier** une variable de la condition, sinon la condition reste toujours vraie et la boucle ne s’arrête jamais. Le simulateur arrête automatiquement un programme qui dépasse la limite d’instructions (réglable dans les paramètres), et tu peux aussi cliquer sur **Arrêter**.',
      },
    ],
    quiz: [
      { q: 'i ← 1; TantQue i ≤ 3 Faire Afficher(i); FinTantQue — que se passe-t-il ?', options: ['Affiche 1, 2, 3', 'Boucle infinie', 'Rien'], answer: 1, explain: 'i n’est jamais modifié : la condition reste toujours vraie.' },
    ],
  },
  {
    id: 'n2-repeter',
    level: 2,
    module: 8,
    title: 'La boucle Répéter',
    summary: 'Répéter au moins une fois, jusqu’à ce qu’une condition devienne vraie.',
    objectives: ['Écrire Répéter … JusquÀ', 'Valider une saisie'],
    sections: [
      {
        title: 'Répéter … JusquÀ',
        body: 'Le corps est exécuté **au moins une fois**, puis la condition est vérifiée **à la fin**. La boucle s’arrête quand la condition devient **VRAIE**. `JusquÀ condition` se termine par un point-virgule.\n\nC’est la boucle idéale pour **valider une saisie** : on redemande tant que la valeur est incorrecte.',
        code: P('Positif', ['nombre : entier;'], ['Répéter', '    Écrire("Entre un nombre positif :");', '    Lire(nombre);', 'JusquÀ nombre > 0;', 'Afficher("Merci, tu as saisi ", nombre);']),
        inputs: [-4, 0, 6],
      },
    ],
    quiz: [
      { q: 'Combien de fois au minimum s’exécute le corps d’un Répéter ?', options: ['0', '1', '2'], answer: 1, explain: 'La condition est testée à la fin : le corps est exécuté au moins une fois.' },
    ],
  },

  // ======================= NIVEAU 3 =======================
  {
    id: 'n3-compteurs',
    level: 3,
    module: 1,
    title: 'Les compteurs',
    summary: 'Compter combien de fois un événement se produit.',
    objectives: ['Initialiser un compteur', 'L’augmenter au bon moment'],
    sections: [
      {
        title: 'Le principe',
        body: 'Un **compteur** est une variable entière qui :\n\n1. est initialisée à **0** avant la boucle ;\n2. augmente de 1 (`compteur ← compteur + 1;`) chaque fois que l’événement se produit.',
        code: P('CompterPairs', ['i, compteur : entier;'], ['compteur ← 0;', 'Pour i ← 1 À 20 Faire', '    Si i MOD 2 = 0 Alors', '        compteur ← compteur + 1;', '    FinSi', 'FinPour', 'Afficher("Nombres pairs entre 1 et 20 : ", compteur);']),
      },
    ],
    quiz: [{ q: 'Avant la boucle, un compteur vaut généralement…', options: ['0', '1', 'rien'], answer: 0, explain: 'On n’a encore rien compté : le compteur commence à 0.' }],
  },
  {
    id: 'n3-accumulateurs',
    level: 3,
    module: 2,
    title: 'Les accumulateurs',
    summary: 'Additionner (ou multiplier) des valeurs au fil d’une boucle.',
    objectives: ['Initialiser un accumulateur', 'Calculer une somme ou un produit'],
    sections: [
      {
        title: 'Somme et produit',
        body: 'Un **accumulateur** cumule des valeurs : `somme ← somme + valeur;`. Une somme commence à **0** ; un produit commence à **1**.',
        code: P('Ventes', ['i : entier;', 'vente, total : réel;'], ['total ← 0;', 'Pour i ← 1 À 3 Faire', '    Écrire("Vente du jour ", i, " :");', '    Lire(vente);', '    total ← total + vente;', 'FinPour', 'Afficher("Total des ventes : ", total, " HTG");']),
        inputs: [1200, 850, 940],
      },
    ],
    quiz: [{ q: 'Un produit (multiplications successives) doit commencer à…', options: ['0', '1'], answer: 1, explain: 'Multiplier par 0 donnerait toujours 0 : un produit commence à 1.' }],
  },
  {
    id: 'n3-validation',
    level: 3,
    module: 3,
    title: 'La validation des données',
    summary: 'Refuser les valeurs impossibles saisies par l’utilisateur.',
    objectives: ['Repérer les données invalides', 'Redemander une saisie'],
    sections: [
      {
        title: 'Ne jamais faire confiance à la saisie',
        body: 'Un utilisateur peut se tromper : une note de 25 sur 20, un âge négatif, une quantité nulle… Un bon algorithme **vérifie** les données avant de les utiliser, en général avec une boucle Répéter.',
        code: P('Quantite', ['quantite : entier;'], ['Répéter', '    Écrire("Quantité (entre 1 et 50) :");', '    Lire(quantite);', '    Si quantite < 1 OU quantite > 50 Alors', '        Afficher("Quantité invalide, recommence.");', '    FinSi', 'JusquÀ quantite ≥ 1 ET quantite ≤ 50;', 'Afficher("Quantité acceptée : ", quantite);']),
        inputs: [0, 70, 12],
      },
    ],
    quiz: [{ q: 'Quelle boucle convient le mieux pour redemander une saisie ?', options: ['Pour', 'Répéter'], answer: 1, explain: 'On doit demander au moins une fois, et on ne sait pas combien de fois il faudra recommencer.' }],
  },
  {
    id: 'n3-min-max',
    level: 3,
    module: 4,
    title: 'Minimum et maximum',
    summary: 'Trouver la plus petite ou la plus grande valeur d’une série.',
    objectives: ['Initialiser avec la première valeur', 'Mettre à jour le min et le max'],
    sections: [
      {
        title: 'Garder le meilleur jusqu’ici',
        body: 'On lit la première valeur et on la considère comme le maximum provisoire. Pour chaque valeur suivante, si elle est plus grande que le maximum, elle devient le nouveau maximum.',
        code: P('Maximum', ['i, x, max : entier;'], ['Lire(x);', 'max ← x;', 'Pour i ← 2 À 4 Faire', '    Lire(x);', '    Si x > max Alors', '        max ← x;', '    FinSi', 'FinPour', 'Afficher("Maximum : ", max);']),
        inputs: [7, 3, 12, 5],
      },
    ],
    quiz: [{ q: 'Pourquoi initialiser max avec la première valeur plutôt qu’avec 0 ?', options: ['C’est plus joli', 'Si toutes les valeurs sont négatives, 0 serait faux'], answer: 1, explain: 'Avec -5, -2 et -9, le maximum est -2 : 0 ne fait pas partie des valeurs.' }],
  },
  {
    id: 'n3-statistiques',
    level: 3,
    module: 5,
    title: 'Calculs statistiques simples',
    summary: 'Moyenne, pourcentage et décomposition avec DIV et MOD.',
    objectives: ['Calculer une moyenne et un pourcentage', 'Combiner compteurs et accumulateurs'],
    sections: [
      {
        title: 'Moyenne et pourcentage',
        body: '- **Moyenne** = somme des valeurs / nombre de valeurs.\n- **Pourcentage** = nombre de cas favorables × 100 / nombre total.\n\nCes calculs se font **après** la boucle, quand toutes les données ont été lues.',
        code: P('Classe', ['n, i, admis : entier;', 'm, somme : réel;'], ['n ← 4;', 'somme ← 0;', 'admis ← 0;', 'Pour i ← 1 À n Faire', '    Lire(m);', '    somme ← somme + m;', '    Si m ≥ 10 Alors', '        admis ← admis + 1;', '    FinSi', 'FinPour', 'Afficher("Moyenne de la classe : ", somme / n);', 'Afficher("Taux de réussite : ", admis * 100 / n, " %");']),
        inputs: [12, 8, 15, 11],
      },
    ],
    quiz: [{ q: 'Où calcule-t-on la moyenne ?', options: ['Dans la boucle', 'Après la boucle'], answer: 1, explain: 'Il faut connaître toutes les valeurs avant de diviser la somme.' }],
  },
  {
    id: 'n3-tableaux',
    level: 3,
    module: 6,
    title: 'Introduction aux tableaux',
    summary: 'Ranger plusieurs valeurs du même type sous un même nom.',
    objectives: ['Déclarer un tableau', 'Accéder à une case avec son indice', 'Parcourir un tableau avec Pour'],
    sections: [
      {
        title: 'Un tableau, plusieurs cases',
        body: 'Un **tableau** est une variable qui contient plusieurs cases numérotées. On le déclare avec ses bornes : `notes : tableau[1..5] de réel;` crée 5 cases, de `notes[1]` à `notes[5]`.\n\nLe numéro entre crochets s’appelle l’**indice**. Il peut être une variable, ce qui permet de parcourir le tableau avec une boucle Pour.',
        code: P('Tableau', ['notes : tableau[1..5] de réel;', 'i : entier;'], ['Pour i ← 1 À 5 Faire', '    notes[i] ← i * 2.5;', 'FinPour', 'Pour i ← 1 À 5 Faire', '    Afficher("notes[", i, "] = ", notes[i]);', 'FinPour']),
      },
      {
        title: 'Attention aux indices',
        body: 'Utiliser une case qui n’existe pas (par exemple `notes[6]` pour un tableau de 5 cases) provoque une erreur. Observe le tableau dans la mémoire pendant l’exécution pas à pas.',
      },
    ],
    quiz: [{ q: 't : tableau[1..10] de entier; combien de cases ?', options: ['9', '10', '11'], answer: 1, explain: 'Les indices vont de 1 à 10 : il y a 10 cases.' }],
  },
  {
    id: 'n3-projets',
    level: 3,
    module: 7,
    title: 'Projets pratiques',
    summary: 'Mettre en œuvre tout ce que tu as appris dans des situations réelles.',
    objectives: ['Lire un cahier des charges', 'Découper un problème', 'Tester son programme avec plusieurs jeux de données'],
    sections: [
      {
        title: 'Lire un cahier des charges',
        body: 'Un **cahier des charges** décrit précisément ce que le programme doit faire. Avant de coder :\n\n1. Souligne les **données** à demander.\n2. Repère les **calculs** et les **conditions**.\n3. Note ce qu’il faut **afficher**.\n4. Prépare des exemples de valeurs pour tester ton programme.\n\nLes projets de la section Exercices sont inspirés de situations de la vie quotidienne en Haïti : moyenne scolaire, facture de boutique, monnaie en gourdes, salaire, budget…',
      },
    ],
    quiz: [{ q: 'Que fait-on avant d’écrire le code d’un projet ?', options: ['On commence directement', 'On analyse le cahier des charges'], answer: 1, explain: 'Bien comprendre le problème évite beaucoup d’erreurs.' }],
  },
];

export const lessonById = (id: string) => LESSONS.find((l) => l.id === id);

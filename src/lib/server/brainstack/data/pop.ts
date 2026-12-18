// Pop culture: books, games and films.

type Q = [string, string, string, string, string];
export type Shelf = 'Books' | 'Games' | 'Films';

/** Pop Quiz: the question, the right answer, then three wrong ones. */
export const POP: Record<Shelf, Q[]> = {
	Books: [
		['Who wrote Pride and Prejudice?', 'Jane Austen', 'Charlotte Brontë', 'Emily Dickinson', 'Mary Shelley'],
		['Who created Sherlock Holmes?', 'Arthur Conan Doyle', 'Agatha Christie', 'Edgar Allan Poe', 'H. G. Wells'],
		['Who wrote The Hobbit?', 'J. R. R. Tolkien', 'C. S. Lewis', 'Terry Pratchett', 'Philip Pullman'],
		['Who wrote Frankenstein?', 'Mary Shelley', 'Bram Stoker', 'Oscar Wilde', 'Robert Louis Stevenson'],
		['What is Moby Dick?', 'A white whale', 'A pirate ship', 'A sea captain', 'A giant squid'],
		['Where does Paddington Bear come from?', 'Peru', 'Brazil', 'Canada', 'India'],
		['Where does the wardrobe lead?', 'Narnia', 'Neverland', 'Wonderland', 'Oz'],
		['Who is the heroine of The Hunger Games?', 'Katniss Everdeen', 'Tris Prior', 'Hermione Granger', 'Bella Swan'],
		['Who wrote The Handmaid’s Tale?', 'Margaret Atwood', 'Toni Morrison', 'Ursula K. Le Guin', 'Doris Lessing'],
		['Who is the lawyer in To Kill a Mockingbird?', 'Atticus Finch', 'Nick Carraway', 'Boo Radley', 'Sydney Carton'],
		['Who wrote The Great Gatsby?', 'F. Scott Fitzgerald', 'Ernest Hemingway', 'John Steinbeck', 'William Faulkner'],
		['Who solves Murder on the Orient Express?', 'Hercule Poirot', 'Miss Marple', 'Sherlock Holmes', 'Inspector Morse'],
		['Which number follows “Fahrenheit” in Ray Bradbury’s title?', '451', '911', '212', '1984'],
		['In The Hitchhiker’s Guide, what is the answer to everything?', '42', '7', '101', '3.14'],
		['What is Charlotte in Charlotte’s Web?', 'A spider', 'A pig', 'A goose', 'A mouse'],
		['Who wrote Dune?', 'Frank Herbert', 'Isaac Asimov', 'Arthur C. Clarke', 'Philip K. Dick'],
		['What does Don Quixote mistake for giants?', 'Windmills', 'Trees', 'Horses', 'Towers'],
		['Who wrote The Da Vinci Code?', 'Dan Brown', 'John Grisham', 'Lee Child', 'Umberto Eco'],
		['How many March sisters are there in Little Women?', 'Four', 'Three', 'Five', 'Two'],
		['Who wrote The Shining?', 'Stephen King', 'Dean Koontz', 'Anne Rice', 'James Herbert'],
		['Which detective has a friend called Dr Watson?', 'Sherlock Holmes', 'Hercule Poirot', 'Father Brown', 'Sam Spade'],
		['What is the name of Harry Potter’s owl?', 'Hedwig', 'Errol', 'Scabbers', 'Crookshanks'],
		['Who wrote Matilda and The BFG?', 'Roald Dahl', 'Enid Blyton', 'Dr. Seuss', 'David Walliams'],
		['Whose ghost visits Scrooge first?', 'Jacob Marley’s', 'Tiny Tim’s', 'Bob Cratchit’s', 'Mr Fezziwig’s'],
		['Who wrote Nineteen Eighty-Four?', 'George Orwell', 'Aldous Huxley', 'H. G. Wells', 'Anthony Burgess']
	],
	Games: [
		['What is Mario’s brother called?', 'Luigi', 'Wario', 'Toad', 'Yoshi'],
		['Which company makes the PlayStation?', 'Sony', 'Nintendo', 'Microsoft', 'Sega'],
		['Which Minecraft creature sneaks up and explodes?', 'Creeper', 'Enderman', 'Skeleton', 'Zombie'],
		['Who do you play as in The Legend of Zelda?', 'Link', 'Zelda', 'Ganon', 'Epona'],
		['What does Sonic collect?', 'Rings', 'Coins', 'Stars', 'Bananas'],
		['Blinky, Pinky, Inky and who haunt Pac-Man?', 'Clyde', 'Binky', 'Boo', 'Casper'],
		['Who is the hero of Halo?', 'Master Chief', 'Marcus Fenix', 'Commander Shepard', 'Doom Slayer'],
		['Which game moves you to a farm in Pelican Town?', 'Stardew Valley', 'Animal Crossing', 'FarmVille', 'Harvest Moon'],
		['Who is hiding among the crew in Among Us?', 'An impostor', 'A spy', 'A ghost', 'A robot'],
		['Which underwater city is in BioShock?', 'Rapture', 'Columbia', 'Midgar', 'Vice City'],
		['Which AI promises you cake in Portal?', 'GLaDOS', 'Cortana', 'SHODAN', 'EDI'],
		['What money do the Sims use?', 'Simoleons', 'Gil', 'Rupees', 'Bells'],
		['Geralt of Rivia stars in which series?', 'The Witcher', 'Dark Souls', 'Dragon Age', 'Fable'],
		['Which game drops players from a Battle Bus?', 'Fortnite', 'PUBG', 'Apex Legends', 'Overwatch'],
		['Which handheld did Nintendo launch in 1989?', 'Game Boy', 'Game Gear', 'DS', 'Switch'],
		['Which writer helped build the world of Elden Ring?', 'George R. R. Martin', 'Stephen King', 'Neil Gaiman', 'Brandon Sanderson'],
		['Who sells you a house in Animal Crossing?', 'Tom Nook', 'K.K. Slider', 'Isabelle', 'Blathers'],
		['Who is the hero of Red Dead Redemption 2?', 'Arthur Morgan', 'Dutch van der Linde', 'Nathan Drake', 'Trevor Philips'],
		['Which studio makes Grand Theft Auto?', 'Rockstar', 'Ubisoft', 'Valve', 'Bethesda'],
		['Who stole the eggs in Angry Birds?', 'Pigs', 'Cats', 'Foxes', 'Monkeys'],
		['Which company released Pong in 1972?', 'Atari', 'Nintendo', 'Sega', 'Namco'],
		['Kratos is the hero of which series?', 'God of War', 'Devil May Cry', 'Assassin’s Creed', 'Dark Souls'],
		['Which shop does Steam belong to?', 'Valve', 'Epic Games', 'EA', 'Blizzard'],
		['What colour is Pac-Man?', 'Yellow', 'Red', 'Blue', 'Green']
	],
	Films: [
		['Who directed Jurassic Park?', 'Steven Spielberg', 'James Cameron', 'George Lucas', 'Ridley Scott'],
		['Who directed Titanic?', 'James Cameron', 'Steven Spielberg', 'Ron Howard', 'Peter Jackson'],
		['Which was the first full-length computer-animated film?', 'Toy Story', 'Shrek', 'A Bug’s Life', 'Ice Age'],
		['Which kingdom is Frozen set in?', 'Arendelle', 'Corona', 'Agrabah', 'Atlantica'],
		['Which film was the first not in English to win Best Picture?', 'Parasite', 'Roma', 'Amélie', 'Life Is Beautiful'],
		['Where is Black Panther king?', 'Wakanda', 'Asgard', 'Zamunda', 'Genosha'],
		['Who plays Iron Man?', 'Robert Downey Jr.', 'Chris Evans', 'Chris Hemsworth', 'Mark Ruffalo'],
		['Which pill does Neo take in The Matrix?', 'Red', 'Blue', 'Green', 'White'],
		['How fast must the DeLorean go to travel in time?', '88 mph', '60 mph', '100 mph', '121 mph'],
		['Who played the Joker in The Dark Knight?', 'Heath Ledger', 'Joaquin Phoenix', 'Jack Nicholson', 'Jared Leto'],
		['Which Studio Ghibli film is set in a bathhouse for spirits?', 'Spirited Away', 'My Neighbor Totoro', 'Ponyo', 'Princess Mononoke'],
		['What is Dorothy’s dog called in The Wizard of Oz?', 'Toto', 'Rex', 'Lassie', 'Benji'],
		['Who directed Barbie in 2023?', 'Greta Gerwig', 'Sofia Coppola', 'Patty Jenkins', 'Emerald Fennell'],
		['Who directed Oppenheimer?', 'Christopher Nolan', 'Denis Villeneuve', 'David Fincher', 'Martin Scorsese'],
		['What are Wolverine’s claws made of?', 'Adamantium', 'Vibranium', 'Titanium', 'Mithril'],
		['Who is Simba’s father?', 'Mufasa', 'Scar', 'Rafiki', 'Zazu'],
		['Which film has earned the most at the box office worldwide?', 'Avatar', 'Titanic', 'Jurassic World', 'Frozen II'],
		['In which film does Tom Hanks befriend a volleyball?', 'Cast Away', 'Big', 'Forrest Gump', 'The Terminal'],
		['Which city does Rocky Balboa come from?', 'Philadelphia', 'Boston', 'Chicago', 'Detroit'],
		['What is the family name in The Godfather?', 'Corleone', 'Soprano', 'Montana', 'Gambino'],
		['What kind of creature is Shrek?', 'An ogre', 'A troll', 'A goblin', 'A giant'],
		['Which film has the Bates Motel?', 'Psycho', 'The Birds', 'Vertigo', 'The Shining'],
		['What does E.T. want to do?', 'Phone home', 'Take over', 'Go to school', 'Find a wife'],
		['What colour is Luke’s first lightsaber?', 'Blue', 'Green', 'Red', 'Purple'],
		['Which actor voices Woody in Toy Story?', 'Tom Hanks', 'Tim Allen', 'Billy Crystal', 'John Goodman']
	]
};

/** Pokémon, for Pop Quiz: one now and then, in place of a question about another game. (Words only: the pictures and sounds aren't ours.) */
export const POKEMON: Q[] = [
	['Which Pokémon is number 1 in the Pokédex?', 'Bulbasaur', 'Pikachu', 'Charmander', 'Mew'],
	['What type of Pokémon is Pikachu?', 'Electric', 'Fire', 'Normal', 'Psychic'],
	['Which Pokémon evolves into Gyarados?', 'Magikarp', 'Goldeen', 'Horsea', 'Staryu'],
	['Who is Ash’s partner in the Pokémon TV series?', 'Pikachu', 'Eevee', 'Squirtle', 'Meowth'],
	['Which of these is a Fire-type starter Pokémon?', 'Charmander', 'Squirtle', 'Bulbasaur', 'Pikachu'],
	['Which stone turns Pikachu into Raichu?', 'Thunder Stone', 'Fire Stone', 'Moon Stone', 'Water Stone'],
	['Which Pokémon can become Vaporeon, Jolteon or Flareon?', 'Eevee', 'Ditto', 'Vulpix', 'Porygon'],
	['Which villains keep chasing Ash’s Pikachu?', 'Team Rocket', 'Team Magma', 'Team Galactic', 'Team Skull'],
	['Which pink, blob-like Pokémon can turn into any other?', 'Ditto', 'Jigglypuff', 'Clefairy', 'Slowpoke'],
	['Which Pokémon did scientists make from Mew’s DNA?', 'Mewtwo', 'Lugia', 'Zapdos', 'Dragonite'],
	['Which region are the first Pokémon games set in?', 'Kanto', 'Johto', 'Hoenn', 'Sinnoh'],
	['In which year did Pokémon GO come out?', '2016', '2010', '2013', '2019'],
	['How does Jigglypuff send people to sleep?', 'By singing', 'By dancing', 'By yawning', 'By spinning'],
	['How many kinds of Pokémon were in the first generation?', '151', '99', '251', '386'],
	['Which sleeping Pokémon blocks the road until you wake it?', 'Snorlax', 'Onix', 'Rhydon', 'Machamp'],
	['What does Charmander finally grow into?', 'Charizard', 'Dragonite', 'Arcanine', 'Moltres']
];

/** Emoji Flicks: a title in emoji, by what it is. */
export const FLICKS: Record<'film' | 'book' | 'game', [string, string][]> = {
	film: [
		['🦁👑', 'The Lion King'],
		['🚢🧊💔', 'Titanic'],
		['🕷️👨', 'Spider-Man'],
		['🦖🦕🏞️', 'Jurassic Park'],
		['👻🚫', 'Ghostbusters'],
		['🐠🔍🌊', 'Finding Nemo'],
		['🧙‍♂️💍🌋', 'The Lord of the Rings'],
		['⚡👓🧙', 'Harry Potter'],
		['🦈🏖️😱', 'Jaws'],
		['🏠🎈👴', 'Up'],
		['🧸🤠🚀', 'Toy Story'],
		['❄️👸⛄', 'Frozen'],
		['🦍🌍', 'Planet of the Apes'],
		['🤖❤️🌱', 'WALL·E'],
		['🦇👨🌃', 'Batman'],
		['🏴‍☠️🌴🚢', 'Pirates of the Caribbean'],
		['👽📞🏠🚲', 'E.T.'],
		['🐀👨‍🍳🇫🇷', 'Ratatouille'],
		['🚗⚡⏰', 'Back to the Future'],
		['🌪️👠🦁🤖', 'The Wizard of Oz'],
		['🥋🐼', 'Kung Fu Panda'],
		['🐝⚖️', 'Bee Movie'],
		['👨‍🚀🌽⏳🕳️', 'Interstellar'],
		['🌊👸🛶', 'Moana'],
		['💀🎸🇲🇽', 'Coco'],
		['🔴💊🔵💊😎', 'The Matrix'],
		['🏃🍫🦐', 'Forrest Gump'],
		['🐧🐧🧊🎶', 'Happy Feet'],
		['🐷🚜🐑', 'Babe'],
		['🥊🥚🏃🏛️', 'Rocky']
	],
	book: [
		['🍫🏭🎫', 'Charlie and the Chocolate Factory'],
		['🧛🏰🌙', 'Dracula'],
		['⚓🐋🤍', 'Moby-Dick'],
		['🐷🐴🚜', 'Animal Farm'],
		['🏹🍞🔥👧', 'The Hunger Games'],
		['👧🐇⏰🕳️', 'Alice in Wonderland'],
		['🕵️🎻🔎', 'Sherlock Holmes'],
		['🏝️👦🐚🪰', 'Lord of the Flies'],
		['👴🎣🌊', 'The Old Man and the Sea'],
		['🦁🧙‍♀️🚪', 'The Chronicles of Narnia'],
		['🐛🍎🍐🦋', 'The Very Hungry Caterpillar'],
		['🏝️🗺️💰', 'Treasure Island'],
		['🌍🎈8️⃣0️⃣', 'Around the World in Eighty Days'],
		['🤴🌹🦊🪐', 'The Little Prince'],
		['🕷️🐷🕸️', 'Charlotte’s Web'],
		['🧟⚡🧪', 'Frankenstein'],
		['👧❤️🧌🥀', 'Beauty and the Beast'],
		['🐻🍯🎈', 'Winnie-the-Pooh'],
		['👁️📺1️⃣9️⃣', 'Nineteen Eighty-Four'],
		['🥂💚🚗', 'The Great Gatsby']
	],
	game: [
		['⛏️🧱🌲', 'Minecraft'],
		['🍄👨‍🔧⭐', 'Super Mario'],
		['🦔💨💍', 'Sonic the Hedgehog'],
		['🟡👻🍒', 'Pac-Man'],
		['🐦💢🐷', 'Angry Birds'],
		['🌻🆚🧟', 'Plants vs. Zombies'],
		['🐸🚗🛣️', 'Frogger'],
		['👨‍🚀🔪🤫', 'Among Us'],
		['🦍🛢️🪜', 'Donkey Kong'],
		['🗡️🛡️🧝👸', 'The Legend of Zelda'],
		['🍬💥', 'Candy Crush'],
		['🚘⚽🚀', 'Rocket League'],
		['🏃🚇👮', 'Subway Surfers'],
		['🐻🎤🌙😱', 'Five Nights at Freddy’s'],
		['🎸🦸', 'Guitar Hero'],
		['🚌🎈🪂🏆', 'Fortnite'],
		['👾👾🚀', 'Space Invaders'],
		['🏎️🍌🍄', 'Mario Kart'],
		['🏠🛋️👪💬', 'The Sims'],
		['🐑🌾🪵🧱', 'Catan']
	]
};

/** Whose World: a character, and where they're from. */
export const CAST: Record<Shelf, [string, string][]> = {
	Books: [
		['Atticus Finch', 'To Kill a Mockingbird'], ['Elizabeth Bennet', 'Pride and Prejudice'], ['Captain Ahab', 'Moby-Dick'], ['Winston Smith', 'Nineteen Eighty-Four'], ['Nick Carraway', 'The Great Gatsby'], ['Bilbo Baggins', 'The Hobbit'], ['Heathcliff', 'Wuthering Heights'], ['Jo March', 'Little Women'], ['Long John Silver', 'Treasure Island'], ['Mr Tumnus', 'The Lion, the Witch and the Wardrobe'],
		['Miss Havisham', 'Great Expectations'], ['Van Helsing', 'Dracula'], ['Katniss Everdeen', 'The Hunger Games'], ['Holden Caulfield', 'The Catcher in the Rye'], ['Tiny Tim', 'A Christmas Carol'], ['Jean Valjean', 'Les Misérables'], ['Piggy', 'Lord of the Flies'], ['Lisbeth Salander', 'The Girl with the Dragon Tattoo'], ['Paul Atreides', 'Dune'], ['Phileas Fogg', 'Around the World in Eighty Days']
	],
	Films: [
		['Marty McFly', 'Back to the Future'], ['Ellen Ripley', 'Alien'], ['Jack Dawson', 'Titanic'], ['Neo', 'The Matrix'], ['Vito Corleone', 'The Godfather'], ['Buzz Lightyear', 'Toy Story'], ['Olaf', 'Frozen'], ['Timon and Pumbaa', 'The Lion King'], ['Jack Sparrow', 'Pirates of the Caribbean'], ['Sarah Connor', 'The Terminator'],
		['Maximus', 'Gladiator'], ['Dom Cobb', 'Inception'], ['Andy Dufresne', 'The Shawshank Redemption'], ['Vincent Vega', 'Pulp Fiction'], ['Chihiro', 'Spirited Away'], ['Dory', 'Finding Nemo'], ['Norman Bates', 'Psycho'], ['Sandy Olsson', 'Grease'], ['Miguel Rivera', 'Coco'], ['Clarice Starling', 'The Silence of the Lambs']
	],
	Games: [
		['Master Chief', 'Halo'], ['Lara Croft', 'Tomb Raider'], ['Kratos', 'God of War'], ['Ellie and Joel', 'The Last of Us'], ['Cloud Strife', 'Final Fantasy VII'], ['Solid Snake', 'Metal Gear Solid'], ['Geralt', 'The Witcher'], ['Samus Aran', 'Metroid'], ['GLaDOS', 'Portal'], ['Gordon Freeman', 'Half-Life'],
		['Ezio Auditore', 'Assassin’s Creed II'], ['Nathan Drake', 'Uncharted'], ['Arthur Morgan', 'Red Dead Redemption 2'], ['Tom Nook', 'Animal Crossing'], ['Chun-Li', 'Street Fighter'], ['Commander Shepard', 'Mass Effect'], ['Aloy', 'Horizon Zero Dawn'], ['Jill Valentine', 'Resident Evil'], ['Sub-Zero', 'Mortal Kombat'], ['Waluigi', 'Mario Kart']
	]
};

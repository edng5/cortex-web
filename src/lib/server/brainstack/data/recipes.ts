// What's Cooking: dishes, what goes in the usual recipe, and what doesn't. Each: its name, its emoji, where it's
// from, what's in it, and tempting things that aren't (never anything some cooks do put in).

export type Dish = [name: string, emoji: string, from: string, has: string, not: string];

/** Every ingredient, with the picture it's shown with. */
export const LARDER: Record<string, string> = {
	// Vegetables, herbs and fruit
	tomatoes: '🍅', onion: '🧅', 'red onion': '🧅', garlic: '🧄', potatoes: '🥔', carrots: '🥕', celery: '🥬', cabbage: '🥬', spinach: '🥬', lettuce: '🥬', leeks: '🥬', peas: '🟢', 'green beans': '🌱', corn: '🌽', mushrooms: '🍄', cucumber: '🥒', eggplant: '🍆', zucchini: '🥒', 'bell peppers': '🫑', chili: '🌶️', avocado: '🥑', beets: '🟣', pumpkin: '🎃', ginger: '🟡', 'spring onions': '🌱', 'bean sprouts': '🌱', seaweed: '🌿', basil: '🌿', cilantro: '🌿', parsley: '🌿', dill: '🌿', mint: '🌿', thyme: '🌿', lemongrass: '🌾', olives: '🫒', lemon: '🍋', lime: '🟢', apples: '🍎', bananas: '🍌', strawberries: '🍓', cherries: '🍒', pineapple: '🍍', raisins: '🍇', 'dried apricots': '🍑', 'fresh fruit': '🍓',
	// Meat, fish and eggs
	'ground beef': '🥩', beef: '🥩', 'ground lamb': '🥩', lamb: '🥩', 'ground pork': '🥩', pork: '🥩', bacon: '🥓', ham: '🍖', sausage: '🌭', chorizo: '🌭', chicken: '🍗', rabbit: '🐇', duck: '🦆', 'white fish': '🐟', 'smoked haddock': '🐟', anchovies: '🐟', tuna: '🐟', shrimp: '🦐', crab: '🦀', clams: '🦪', eggs: '🥚', 'egg yolks': '🥚', 'egg whites': '🥚',
	// Dairy
	milk: '🥛', buttermilk: '🥛', 'condensed milk': '🥫', cream: '🥛', 'sour cream': '🥛', yogurt: '🥛', butter: '🧈', mozzarella: '🧀', parmesan: '🧀', pecorino: '🧀', cheddar: '🧀', feta: '🧀', gruyère: '🧀', mascarpone: '🧀', 'cream cheese': '🧀',
	// Grains, beans and nuts
	flour: '🌾', yeast: '🫧', 'baking powder': '🥄', 'baking soda': '🥄', cornstarch: '🥄', gelatin: '🍮', breadcrumbs: '🍞', bread: '🍞', baguette: '🥖', croutons: '🍞', oats: '🥣', rice: '🍚', 'sushi rice': '🍚', 'arborio rice': '🍚', spaghetti: '🍝', 'pasta sheets': '🍝', noodles: '🍜', 'rice noodles': '🍜', 'wheat noodles': '🍜', 'corn tortillas': '🫓', 'thin pancakes': '🫓', 'puff pastry': '🥐', 'filo pastry': '🥐', 'ladyfinger cookies': '🍪', 'crushed cookies': '🍪', chickpeas: '🫘', lentils: '🫘', 'kidney beans': '🫘', 'black beans': '🫘', tofu: '⬜', miso: '🥣', tahini: '🥣', peanuts: '🥜', 'peanut butter': '🥜', almonds: '🌰', walnuts: '🌰', 'pine nuts': '🌰',
	// The cupboard
	salt: '🧂', 'black pepper': '🧂', sugar: '🍬', honey: '🍯', vanilla: '🌼', cinnamon: '🟤', cumin: '🟤', paprika: '🔴', turmeric: '🟡', saffron: '🟡', nutmeg: '🌰', 'star anise': '⭐', 'garam masala': '🟠', 'curry powder': '🟡', 'curry paste': '🟠', 'Sichuan pepper': '🔴', 'caraway seeds': '🟤', 'cocoa powder': '🍫', chocolate: '🍫', coffee: '☕', 'olive oil': '🫒', oil: '🫗', 'sesame oil': '🫗', ghee: '🧈', vinegar: '🍶', 'rice vinegar': '🍶', 'soy sauce': '🍶', 'fish sauce': '🍶', 'hoisin sauce': '🍶', 'Worcestershire sauce': '🍶', 'chili paste': '🌶️', tamarind: '🟤', mustard: '🟡', mayonnaise: '🥣', gravy: '🥣', 'coconut milk': '🥥', 'white wine': '🥂', 'red wine': '🍷', beer: '🍺', kirsch: '🍒', 'beef stock': '🥣', 'fish stock': '🥣'
};

export const DISHES: Dish[] = [
	['Pizza Margherita', '🍕', 'Italy', 'flour, yeast, tomatoes, mozzarella, basil, olive oil', 'eggs, soy sauce, cheddar, potatoes, cream, lemon, cinnamon, butter'],
	['Carbonara, the Roman way', '🍝', 'Italy', 'spaghetti, eggs, pork, pecorino, black pepper', 'cream, tomatoes, basil, mushrooms, shrimp, chili, spinach, white fish'],
	['Guacamole', '🥑', 'Mexico', 'avocado, lime, onion, cilantro, chili, salt', 'mayonnaise, cucumber, basil, cheddar, yogurt, mustard, soy sauce, corn'],
	['Hummus', '🫘', 'the Middle East', 'chickpeas, tahini, lemon, garlic, olive oil, salt', 'kidney beans, cream cheese, peanut butter, mayonnaise, coconut milk, eggs, soy sauce, breadcrumbs'],
	['Fluffy pancakes', '🥞', 'the USA', 'flour, eggs, milk, butter, baking powder, sugar', 'yeast, breadcrumbs, cream cheese, gelatin, coconut milk, almonds, rice, tomatoes'],
	['California roll', '🍣', 'the USA', 'sushi rice, seaweed, crab, avocado, cucumber, rice vinegar', 'cheddar, lettuce, tomatoes, noodles, mushrooms, bread, coconut milk, potatoes'],
	['Paella, the Valencian way', '🥘', 'Spain', 'rice, saffron, chicken, rabbit, green beans, olive oil', 'chorizo, soy sauce, coconut milk, cheddar, cream, potatoes, ginger, corn'],
	['Pad Thai', '🍜', 'Thailand', 'rice noodles, eggs, tamarind, fish sauce, peanuts, bean sprouts', 'coconut milk, curry paste, butter, potatoes, cheddar, cream, olives, lentils'],
	['Beef pho', '🍜', 'Vietnam', 'rice noodles, beef, star anise, ginger, fish sauce, onion', 'coconut milk, cheddar, tomatoes, potatoes, cream, curry powder, butter, peanut butter'],
	['Miso ramen', '🍜', 'Japan', 'wheat noodles, miso, eggs, pork, spring onions, garlic', 'coconut milk, tomatoes, cream, potatoes, lemongrass, mozzarella, basil, olives'],
	['Tiramisu', '🍰', 'Italy', 'mascarpone, coffee, eggs, sugar, ladyfinger cookies, cocoa powder', 'lemon, strawberries, gelatin, coconut milk, peanut butter, yeast, honey, raisins'],
	['Apple pie', '🥧', 'England and the USA', 'apples, flour, butter, sugar, cinnamon, lemon', 'yeast, cocoa powder, cream cheese, black pepper, coconut milk, gelatin, coffee, rice'],
	['Ratatouille', '🍆', 'France', 'eggplant, zucchini, tomatoes, bell peppers, onion, garlic', 'potatoes, cream, cheddar, beef, soy sauce, lentils, corn, peas'],
	['Borscht', '🥣', 'Ukraine', 'beets, cabbage, potatoes, carrots, onion, dill', 'coconut milk, corn, shrimp, basil, noodles, pumpkin, chickpeas, ginger'],
	['Moussaka', '🍆', 'Greece', 'eggplant, ground lamb, tomatoes, onion, milk, flour', 'noodles, rice, coconut milk, kidney beans, soy sauce, corn, mushrooms, spinach'],
	['Shepherd’s pie', '🥧', 'England', 'ground lamb, potatoes, onion, carrots, butter, gravy', 'puff pastry, rice, eggplant, coconut milk, lentils, noodles, ham, yogurt'],
	['Caesar salad', '🥗', 'Mexico', 'lettuce, croutons, parmesan, anchovies, egg yolks, lemon', 'tomatoes, cucumber, olives, feta, corn, beets, avocado, honey'],
	['Greek salad, as they serve it in Greece', '🥗', 'Greece', 'tomatoes, cucumber, feta, olives, red onion, olive oil', 'lettuce, mozzarella, croutons, corn, mayonnaise, bacon, avocado, honey'],
	['Bolognese sauce', '🍝', 'Italy', 'ground beef, tomatoes, onion, carrots, celery, red wine', 'coconut milk, corn, cumin, potatoes, shrimp, soy sauce, cheddar, raisins'],
	['Chili con carne', '🌶️', 'the USA', 'ground beef, kidney beans, tomatoes, chili, cumin, onion', 'cream, potatoes, coconut milk, ginger, noodles, peas, basil, cucumber'],
	['Fish and chips', '🐟', 'England', 'white fish, potatoes, flour, beer, vinegar, salt', 'cheddar, rice, basil, soy sauce, honey, garlic, coconut milk, chickpeas'],
	['Falafel', '🧆', 'the Middle East', 'chickpeas, onion, garlic, parsley, cumin, cilantro', 'ground beef, cheddar, rice, tuna, coconut milk, soy sauce, corn, butter'],
	['Tom yum soup', '🍲', 'Thailand', 'shrimp, lemongrass, lime, chili, fish sauce, mushrooms', 'potatoes, cheddar, butter, bacon, beets, cinnamon, lentils, olives'],
	['Thai green curry', '🍛', 'Thailand', 'coconut milk, chili, lemongrass, fish sauce, chicken, basil', 'tomatoes, kidney beans, cream cheese, raisins, butter, cinnamon, lentils, yogurt'],
	['Butter chicken', '🍛', 'India', 'chicken, butter, tomatoes, cream, yogurt, garam masala', 'potatoes, soy sauce, noodles, olives, lentils, basil, peas, eggs'],
	['Dal', '🍲', 'India', 'lentils, turmeric, cumin, garlic, ginger, ghee', 'eggs, soy sauce, noodles, cheddar, beef, basil, olives, tuna'],
	['Vegetable samosas', '🥟', 'India', 'flour, potatoes, peas, cumin, ginger, chili', 'eggs, rice, soy sauce, tuna, honey, basil, yeast, olives'],
	['Naan bread', '🫓', 'India', 'flour, yeast, yogurt, salt, sugar, butter', 'rice, oats, coconut milk, gelatin, cocoa powder, potatoes, soy sauce, lemon'],
	['Kimchi', '🥬', 'Korea', 'cabbage, chili, garlic, ginger, salt, spring onions', 'tomatoes, butter, cheddar, coconut milk, potatoes, curry powder, basil, olive oil'],
	['Bibimbap', '🍚', 'Korea', 'rice, eggs, carrots, spinach, chili paste, sesame oil', 'cheddar, tomatoes, coconut milk, potatoes, noodles, cream, basil, lemongrass'],
	['Tacos al pastor', '🌮', 'Mexico', 'pork, corn tortillas, pineapple, onion, cilantro, chili', 'cheddar, lettuce, soy sauce, mushrooms, potatoes, basil, coconut milk, peas'],
	['Feijoada', '🫘', 'Brazil', 'black beans, pork, sausage, bacon, onion, garlic', 'coconut milk, corn, soy sauce, cream, noodles, chickpeas, cheddar, ginger'],
	['Ceviche', '🐟', 'Peru', 'white fish, lime, red onion, chili, cilantro, salt', 'cream, butter, flour, cheddar, eggs, rice, mushrooms, cinnamon'],
	['Gazpacho', '🍅', 'Spain', 'tomatoes, cucumber, bell peppers, garlic, olive oil, vinegar', 'cream, carrots, potatoes, noodles, coconut milk, lentils, chicken, peas'],
	['French onion soup', '🧅', 'France', 'onion, butter, beef stock, bread, gruyère, white wine', 'cream, potatoes, carrots, coconut milk, tomatoes, mushrooms, mozzarella, corn'],
	['Quiche Lorraine', '🥧', 'France', 'eggs, cream, bacon, flour, butter, nutmeg', 'tomatoes, spinach, potatoes, mushrooms, corn, yeast, shrimp, peas'],
	['Crêpes', '🥞', 'France', 'flour, eggs, milk, butter, salt', 'baking powder, yeast, cream cheese, oats, gelatin, breadcrumbs, rice, potatoes'],
	['Croissants', '🥐', 'France', 'flour, butter, yeast, milk, sugar, salt', 'cream cheese, baking powder, olive oil, cornstarch, honey, cinnamon, lemon, oats'],
	['Chocolate brownies', '🍫', 'the USA', 'chocolate, butter, eggs, sugar, flour, cocoa powder', 'yeast, lemon, gelatin, oats, coconut milk, raisins, cumin, bananas'],
	['Baked New York cheesecake', '🍰', 'the USA', 'cream cheese, eggs, sugar, crushed cookies, butter, vanilla', 'yeast, mozzarella, cocoa powder, coffee, oats, coconut milk, black pepper, baking powder'],
	['Pavlova', '🍓', 'Australia and New Zealand', 'egg whites, sugar, cream, cornstarch, vinegar, fresh fruit', 'butter, flour, yeast, oats, cream cheese, egg yolks, breadcrumbs, coffee'],
	['Crème brûlée', '🍮', 'France', 'cream, egg yolks, sugar, vanilla', 'flour, butter, gelatin, egg whites, cornstarch, baking powder, cocoa powder, cream cheese'],
	['Banoffee pie', '🍌', 'England', 'bananas, cream, condensed milk, crushed cookies, butter', 'eggs, gelatin, apples, cream cheese, honey, yeast, oats, raisins'],
	['Carrot cake', '🥕', 'England and the USA', 'carrots, flour, eggs, sugar, cinnamon, cream cheese', 'yeast, potatoes, coffee, gelatin, cocoa powder, breadcrumbs, black pepper, mint'],
	['Baklava', '🍯', 'Turkey', 'filo pastry, walnuts, butter, honey, sugar', 'yeast, eggs, cream cheese, cocoa powder, raisins, apples, baking powder, oats'],
	['Pesto', '🌿', 'Italy', 'basil, pine nuts, parmesan, garlic, olive oil, salt', 'cream, butter, mint, tomatoes, peanuts, soy sauce, vinegar, onion'],
	['Tzatziki', '🥒', 'Greece', 'yogurt, cucumber, garlic, olive oil, salt', 'mayonnaise, avocado, tomatoes, feta, basil, mustard, cream cheese, honey'],
	['Mayonnaise', '🥣', 'France and Spain', 'egg yolks, oil, vinegar, mustard, salt', 'milk, cream, yogurt, flour, butter, cornstarch, gelatin, tomatoes'],
	['Miso soup', '🍲', 'Japan', 'miso, tofu, seaweed, spring onions, fish stock', 'butter, coconut milk, tomatoes, lemongrass, cream, cheddar, beef, basil'],
	['Gyoza', '🥟', 'Japan', 'flour, ground pork, cabbage, garlic, ginger, soy sauce', 'cheddar, potatoes, tomatoes, butter, coconut milk, peas, basil, cream'],
	['Peking duck', '🦆', 'China', 'duck, thin pancakes, cucumber, spring onions, hoisin sauce', 'tomatoes, potatoes, cheddar, rice noodles, coconut milk, curry powder, butter, mushrooms'],
	['Goulash', '🍲', 'Hungary', 'beef, paprika, onion, potatoes, caraway seeds, garlic', 'coconut milk, soy sauce, ginger, rice, beets, cheddar, lemongrass, chickpeas'],
	['Jollof rice', '🍚', 'West Africa', 'rice, tomatoes, onion, chili, bell peppers, thyme', 'soy sauce, cheddar, cream, noodles, raisins, basil, lemongrass, potatoes'],
	['Lamb tagine with apricots', '🍲', 'Morocco', 'lamb, dried apricots, cinnamon, onion, ginger, almonds', 'soy sauce, cream, cheddar, kidney beans, corn, coconut milk, basil, noodles'],
	['Shakshuka', '🍳', 'North Africa', 'eggs, tomatoes, bell peppers, onion, cumin, paprika', 'cream, rice, soy sauce, coconut milk, noodles, mustard, shrimp, peas'],
	['Club sandwich', '🥪', 'the USA', 'bread, chicken, bacon, lettuce, tomatoes, mayonnaise', 'beets, peanut butter, tuna, mushrooms, cilantro, pineapple, oats, potatoes'],
	['Banh mi', '🥖', 'Vietnam', 'baguette, pork, carrots, cilantro, chili, cucumber', 'cheddar, beets, avocado, olives, corn, feta, potatoes, kidney beans'],
	['Saffron risotto, as made in Milan', '🍚', 'Italy', 'arborio rice, saffron, butter, onion, white wine, parmesan', 'coconut milk, soy sauce, tomatoes, basil, potatoes, eggs, cumin, ginger'],
	['Lasagne', '🍝', 'Italy', 'pasta sheets, ground beef, tomatoes, milk, flour, parmesan', 'coconut milk, soy sauce, potatoes, corn, cumin, rice, olives, cilantro'],
	['Welsh rarebit', '🧀', 'Wales', 'cheddar, bread, mustard, beer, butter, Worcestershire sauce', 'ham, tomatoes, yogurt, mayonnaise, garlic, soy sauce, olives, honey'],
	['Scones', '🍪', 'Britain', 'flour, butter, milk, baking powder, sugar, salt', 'yeast, cream cheese, cinnamon, gelatin, rice, potatoes, coffee, breadcrumbs'],
	['Irish soda bread', '🍞', 'Ireland', 'flour, buttermilk, baking soda, salt', 'yeast, olive oil, potatoes, cheddar, rice, cream, garlic, gelatin'],
	['Key lime pie', '🥧', 'Florida', 'condensed milk, lime, egg yolks, crushed cookies, butter', 'gelatin, flour, apples, cinnamon, cocoa powder, yeast, cream cheese, coffee'],
	['Mapo tofu', '🌶️', 'China', 'tofu, ground pork, chili paste, Sichuan pepper, garlic, soy sauce', 'coconut milk, cheddar, tomatoes, potatoes, butter, lemongrass, basil, cream'],
	['Beef Wellington', '🥩', 'England', 'beef, puff pastry, mushrooms, ham, mustard, egg yolks', 'potatoes, rice, tomatoes, coconut milk, cheddar, lentils, peas, yogurt'],
	['Coq au vin', '🍷', 'France', 'chicken, red wine, mushrooms, bacon, onion, thyme', 'soy sauce, coconut milk, lentils, rice, cheddar, ginger, corn, yogurt'],
	['Black Forest cake', '🍒', 'Germany', 'cherries, cream, cocoa powder, eggs, flour, kirsch', 'yeast, lemon, coconut milk, strawberries, cinnamon, oats, peanut butter, raisins'],
	['Satay sauce', '🥜', 'Indonesia', 'peanuts, coconut milk, soy sauce, chili, garlic, sugar', 'tomatoes, butter, cheddar, cream, mustard, basil, flour, yogurt'],
	['Swedish meatballs', '🧆', 'Sweden', 'ground beef, ground pork, breadcrumbs, cream, onion, eggs', 'tomatoes, coconut milk, cheddar, rice, basil, chili, chickpeas, peas'],
	['Cullen skink', '🐟', 'Scotland', 'smoked haddock, potatoes, onion, milk, butter', 'tomatoes, saffron, shrimp, coconut milk, noodles, cheddar, ginger, red wine'],
	['New England clam chowder', '🦪', 'the USA', 'clams, potatoes, cream, onion, bacon, celery', 'tomatoes, coconut milk, noodles, rice, cheddar, lentils, soy sauce, beets'],
	['Coleslaw', '🥗', 'the Netherlands and the USA', 'cabbage, carrots, mayonnaise, vinegar, salt', 'soy sauce, potatoes, tomatoes, feta, cucumber, beets, butter, rice'],
	['French toast', '🍞', 'an ancient idea, loved everywhere', 'bread, eggs, milk, butter, cinnamon', 'yeast, cumin, gelatin, cream cheese, rice, potatoes, beets, oats']
];

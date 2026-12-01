import json
from pathlib import Path
# exercise | Spanish | equipment | measure (optional)
groups={
'Chest':('Triceps,Shoulders','Control the descent, keep shoulder blades stable and press through a comfortable range.', '''Barbell Bench Press|Press de banca|Barbell
Incline Barbell Bench Press|Press inclinado con barra|Barbell
Decline Barbell Bench Press|Press declinado con barra|Barbell
Dumbbell Bench Press|Press con mancuernas|Dumbbells
Incline Dumbbell Press|Press inclinado con mancuernas|Dumbbells
Decline Dumbbell Press|Press declinado con mancuernas|Dumbbells
Dumbbell Fly|Aperturas con mancuernas|Dumbbells
Incline Dumbbell Fly|Aperturas inclinadas|Dumbbells
Cable Fly|Aperturas en polea|Cable
Low to High Cable Fly|Aperturas ascendentes|Cable
High to Low Cable Fly|Aperturas descendentes|Cable
Pec Deck|Contractora de pecho|Machine
Machine Chest Press|Press de pecho en máquina|Machine
Smith Machine Bench Press|Press de banca en Smith|Smith machine
Smith Incline Press|Press inclinado en Smith|Smith machine
Push Up|Flexiones|Bodyweight|body
Chest Dip|Fondos para pecho|Bodyweight|body
Assisted Chest Dip|Fondos asistidos|Machine|assisted
Band Chest Press|Press con banda|Bands'''),
'Back':('Biceps,Forearms,Traps','Brace the trunk; pull through the elbows without excessive momentum.', '''Pull Up|Dominadas pronas|Bodyweight|body
Chin Up|Dominadas supinas|Bodyweight|body
Neutral Grip Pull Up|Dominadas neutras|Bodyweight|body
Assisted Pull Up|Dominadas asistidas|Machine|assisted
Lat Pulldown|Jalón al pecho|Cable
Close Grip Lat Pulldown|Jalón agarre cerrado|Cable
Reverse Grip Lat Pulldown|Jalón supino|Cable
Single Arm Lat Pulldown|Jalón unilateral|Cable
Barbell Row|Remo con barra|Barbell
Pendlay Row|Remo Pendlay|Barbell
Reverse Grip Barbell Row|Remo supino con barra|Barbell
Dumbbell Row|Remo con mancuerna|Dumbbells
Chest Supported Dumbbell Row|Remo con apoyo de pecho|Dumbbells
Seated Cable Row|Remo sentado en polea|Cable
Single Arm Cable Row|Remo unilateral en polea|Cable
Machine Row|Remo en máquina|Machine
T Bar Row|Remo en T|Machine
Straight Arm Pulldown|Jalón brazos rectos|Cable
Dumbbell Pullover|Pullover con mancuerna|Dumbbells
Band Row|Remo con banda|Bands
Inverted Row|Remo invertido|Bodyweight|body'''),
'Shoulders':('Triceps,Traps','Keep the torso stable and move without shrugging or swinging.', '''Barbell Overhead Press|Press militar con barra|Barbell
Seated Barbell Press|Press militar sentado|Barbell
Dumbbell Shoulder Press|Press de hombros con mancuernas|Dumbbells
Arnold Press|Press Arnold|Dumbbells
Machine Shoulder Press|Press de hombros en máquina|Machine
Smith Shoulder Press|Press de hombros en Smith|Smith machine
Dumbbell Lateral Raise|Elevaciones laterales|Dumbbells
Cable Lateral Raise|Elevaciones laterales en polea|Cable
Machine Lateral Raise|Elevaciones laterales en máquina|Machine
Dumbbell Front Raise|Elevaciones frontales|Dumbbells
Cable Front Raise|Elevaciones frontales en polea|Cable
Rear Delt Fly|Aperturas posteriores|Dumbbells
Reverse Pec Deck|Contractora inversa|Machine
Cable Rear Delt Fly|Aperturas posteriores en polea|Cable
Face Pull|Face pull|Cable
Band Pull Apart|Aperturas con banda|Bands
Pike Push Up|Flexiones en pica|Bodyweight|body'''),
'Biceps':('Forearms','Keep upper arms steady and control elbow flexion and extension.', '''Barbell Curl|Curl con barra|Barbell
EZ Bar Curl|Curl con barra Z|Barbell
Dumbbell Curl|Curl con mancuernas|Dumbbells
Alternating Dumbbell Curl|Curl alternado|Dumbbells
Hammer Curl|Curl martillo|Dumbbells
Incline Dumbbell Curl|Curl inclinado|Dumbbells
Concentration Curl|Curl concentrado|Dumbbells
Preacher Curl|Curl predicador|Barbell
Dumbbell Preacher Curl|Curl predicador con mancuerna|Dumbbells
Cable Curl|Curl en polea|Cable
Bayesian Cable Curl|Curl bayesiano|Cable
Machine Biceps Curl|Curl en máquina|Machine
Spider Curl|Curl araña|Dumbbells
Band Biceps Curl|Curl con banda|Bands'''),
'Triceps':('Shoulders','Keep elbows controlled and extend without forcing the joint.', '''Cable Triceps Pushdown|Extensión de tríceps en polea|Cable
Rope Pushdown|Extensión con cuerda|Cable
Reverse Grip Pushdown|Extensión supina|Cable
Overhead Cable Extension|Extensión sobre cabeza en polea|Cable
Single Arm Cable Extension|Extensión unilateral en polea|Cable
Dumbbell Overhead Extension|Extensión sobre cabeza con mancuerna|Dumbbells
Skull Crusher|Press francés con barra|Barbell
Dumbbell Skull Crusher|Press francés con mancuernas|Dumbbells
Close Grip Bench Press|Press de banca cerrado|Barbell
Triceps Dip|Fondos para tríceps|Bodyweight|body
Assisted Triceps Dip|Fondos de tríceps asistidos|Machine|assisted
Dumbbell Kickback|Patada de tríceps|Dumbbells
Machine Triceps Extension|Extensión de tríceps en máquina|Machine
Diamond Push Up|Flexiones diamante|Bodyweight|body'''),
'Forearms':('Biceps','Use a controlled wrist motion or maintain a secure grip.', '''Barbell Wrist Curl|Curl de muñeca|Barbell
Reverse Barbell Wrist Curl|Curl inverso de muñeca|Barbell
Dumbbell Wrist Curl|Curl de muñeca con mancuerna|Dumbbells
Reverse Curl|Curl inverso|Barbell
Farmer Hold|Sostén del granjero|Dumbbells|time
Dead Hang|Suspensión en barra|Bodyweight|time
Wrist Roller|Rodillo de muñeca|Machine'''),
'Quads':('Glutes,Abs','Brace, track knees in line with toes and use a comfortable depth.', '''Barbell Back Squat|Sentadilla trasera|Barbell
Front Squat|Sentadilla frontal|Barbell
High Bar Squat|Sentadilla barra alta|Barbell
Goblet Squat|Sentadilla goblet|Dumbbells
Hack Squat|Sentadilla hack|Machine
Leg Press|Prensa de piernas|Machine
Single Leg Press|Prensa unilateral|Machine
Leg Extension|Extensión de rodilla|Machine
Single Leg Extension|Extensión unilateral|Machine
Smith Squat|Sentadilla en Smith|Smith machine
Bulgarian Split Squat|Sentadilla búlgara|Dumbbells
Dumbbell Lunge|Zancadas con mancuernas|Dumbbells
Walking Lunge|Zancadas caminando|Dumbbells
Step Up|Subida al cajón|Dumbbells
Bodyweight Squat|Sentadilla sin carga|Bodyweight|body
Sissy Squat|Sentadilla sissy|Bodyweight|body
Wall Sit|Sentadilla isométrica|Bodyweight|time'''),
'Hamstrings':('Glutes,Back','Control the eccentric; hinge at the hips or flex the knee as appropriate.', '''Romanian Deadlift|Peso muerto rumano|Barbell
Dumbbell Romanian Deadlift|Peso muerto rumano con mancuernas|Dumbbells
Stiff Leg Deadlift|Peso muerto piernas rígidas|Barbell
Single Leg Romanian Deadlift|Peso muerto rumano unilateral|Dumbbells
Lying Leg Curl|Curl femoral acostado|Machine
Seated Leg Curl|Curl femoral sentado|Machine
Standing Leg Curl|Curl femoral de pie|Machine
Nordic Curl|Curl nórdico|Bodyweight|body
Good Morning|Buenos días|Barbell
Band Leg Curl|Curl femoral con banda|Bands'''),
'Glutes':('Hamstrings,Quads','Maintain a stable pelvis and avoid excessive lumbar extension.', '''Barbell Hip Thrust|Hip thrust con barra|Barbell
Smith Hip Thrust|Hip thrust en Smith|Smith machine
Machine Hip Thrust|Hip thrust en máquina|Machine
Glute Bridge|Puente de glúteos|Bodyweight|body
Single Leg Glute Bridge|Puente unilateral|Bodyweight|body
Cable Kickback|Patada de glúteos en polea|Cable
Cable Hip Abduction|Abducción de cadera en polea|Cable
Hip Abduction Machine|Abducción en máquina|Machine
Band Lateral Walk|Caminata lateral con banda|Bands
Cable Pull Through|Pull through en polea|Cable
Kettlebell Deadlift|Peso muerto con kettlebell|Kettlebells
Reverse Lunge|Zancada hacia atrás|Dumbbells'''),
'Calves':('','Use controlled ankle movement with a pause at the top.', '''Standing Calf Raise|Elevación de gemelos de pie|Machine
Seated Calf Raise|Elevación de gemelos sentado|Machine
Leg Press Calf Raise|Gemelos en prensa|Machine
Smith Calf Raise|Gemelos en Smith|Smith machine
Single Leg Calf Raise|Gemelos unilateral|Bodyweight|body
Dumbbell Calf Raise|Gemelos con mancuernas|Dumbbells
Donkey Calf Raise|Gemelos tipo burro|Machine'''),
'Abs':('','Brace the abdomen; avoid pulling on the neck or excessive lumbar arch.', '''Crunch|Crunch abdominal|Bodyweight|body
Cable Crunch|Crunch en polea|Cable
Machine Crunch|Crunch en máquina|Machine
Reverse Crunch|Crunch inverso|Bodyweight|body
Hanging Knee Raise|Elevación de rodillas colgado|Bodyweight|body
Hanging Leg Raise|Elevación de piernas colgado|Bodyweight|body
Ab Wheel Rollout|Rueda abdominal|Bodyweight|body
Plank|Plancha|Bodyweight|time
Side Plank|Plancha lateral|Bodyweight|time
Dead Bug|Dead bug|Bodyweight|body
Bird Dog|Bird dog|Bodyweight|body
Pallof Press|Press Pallof|Cable
Cable Wood Chop|Rotación en polea|Cable
Russian Twist|Giro ruso|Bodyweight|body
Weighted Crunch|Crunch con carga|Dumbbells'''),
'Traps':('Shoulders,Forearms','Raise or stabilize the shoulder girdle without rolling the shoulders.', '''Barbell Shrug|Encogimiento con barra|Barbell
Dumbbell Shrug|Encogimiento con mancuernas|Dumbbells
Smith Shrug|Encogimiento en Smith|Smith machine
Cable Shrug|Encogimiento en polea|Cable
Machine Shrug|Encogimiento en máquina|Machine
Prone Y Raise|Elevación en Y|Dumbbells'''),
'Full body':('Glutes,Back,Quads,Abs','Brace before each rep and use a controlled technique suitable for the load.', '''Conventional Deadlift|Peso muerto convencional|Barbell
Sumo Deadlift|Peso muerto sumo|Barbell
Trap Bar Deadlift|Peso muerto barra hexagonal|Barbell
Kettlebell Swing|Swing con kettlebell|Kettlebells
Kettlebell Clean|Clean con kettlebell|Kettlebells
Kettlebell Snatch|Snatch con kettlebell|Kettlebells
Barbell Clean|Cargada con barra|Barbell
Barbell Thruster|Thruster con barra|Barbell
Dumbbell Thruster|Thruster con mancuernas|Dumbbells
Burpee|Burpee|Bodyweight|body
Turkish Get Up|Levantamiento turco|Kettlebells
Mountain Climber|Escalador|Bodyweight|body''')}
out=[]
for muscle,(secondary,instructions,rows) in groups.items():
 for row in rows.splitlines():
  name,es,equip,*measure=row.split('|'); out.append(dict(id='ex-'+str(len(out)+1).zfill(3),name=name,es=es,muscle=muscle,secondary=secondary.split(',') if secondary else [],equipment=equip,measure=measure[0] if measure else 'load',instructions=instructions))
Path(__file__).resolve().parents[1].joinpath('src/catalog.ts').write_text('import type {Exercise} from "./model.js";\nexport const catalog:Exercise[]='+json.dumps(out,ensure_ascii=False,indent=1)+';\n')
print(len(out))

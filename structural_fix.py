path = r"f:\genmini\jot\components\Community.tsx"

with open(path, 'r', encoding='utf-8', errors='ignore') as f:
    lines = f.readlines()

# Reconstruct the file based on known good structure
new_lines = []
in_main_block = False
for line in lines:
    # Skip the misplaced line 10 if it's there
    if "setIsAdmin(savedUser === '김봉정');" in line and "useEffect" not in "".join(new_lines[-5:]):
         # If it's not inside a useEffect or appropriate place, skip it
         if "setIsAdmin" in line and "useEffect" not in str(new_lines[-10:]):
             continue
    
    # Actually, let's just be very specific.
    new_lines.append(line)

# Let's just fix lines 10-20 specifically
if len(new_lines) > 20:
    # Remove line 10 if it's the one we saw
    if "setIsAdmin" in new_lines[9]:
        del new_lines[9]

# Check for the second setIsAdmin which was also misplaced or duplicated
# Line 18 in previous view was: setIsAdmin(savedUser === '源€遊됱젙');
# It should be inside the useEffect at around line 15-20.

# Let's find the useEffect block
fixed_final = []
skip_next = False
for i, line in enumerate(new_lines):
    if "setIsAdmin(savedUser === '源€遊됱젙');" in line:
        fixed_final.append(line.replace("源€遊됱젙", "김봉정"))
    else:
        fixed_final.append(line)

with open(path, 'w', encoding='utf-8') as f:
    f.writelines(fixed_final)

print("Structural fix complete.")

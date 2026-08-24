with open('src/components/auth/AuthPortal.tsx', 'r') as f:
    lines = f.readlines()

for i, line in enumerate(lines):
    if '`~]/.test(password)' in line and 'w-1.5 h-1.5' in line:
        indent = '              '
        new_line = indent + '<span className={`w-1.5 h-1.5 rounded-full ${hasSpecialChar ? ' + "'bg-[oklch(0.65_0.22_145)]'" + ' : ' + "'bg-[oklch(0.30_0.02_250)]'" + '}`} />' + '\n'
        lines[i] = new_line
        print(f'Fixed line {i+1}')
        break

with open('src/components/auth/AuthPortal.tsx', 'w') as f:
    f.writelines(lines)

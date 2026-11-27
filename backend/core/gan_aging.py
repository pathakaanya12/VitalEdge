"""
Fallback IPCGAN Face Ager stub
"""
class GanFaceAger:
    def __init__(self):
        self.available = False
        self.load_error = "IPCGAN weights not installed"

def target_group_for(current_age, years):
    target = int(current_age + years)
    if target < 30: return 0
    elif target < 40: return 1
    elif target < 50: return 2
    else: return 3

from crewai.tools import BaseTool
from pydantic import BaseModel, Field
from typing import Type
import subprocess
import tempfile
import os


# ---------------------------
# INPUT SCHEMA
# ---------------------------
class CodeExecutorInput(BaseModel):
    code: str = Field(..., description="The Selenium Python script to execute")


# ---------------------------
# TOOL DEFINITION
# ---------------------------
class CodeExecutorTool(BaseTool):
    name: str = "Code Executor Tool"
    description: str = (
        "Executes a Selenium Python script provided as a string and returns "
        "the full output including test results, passed/failed status, and any errors."
    )
    args_schema: Type[BaseModel] = CodeExecutorInput

    def _run(self, code: str) -> str:
        # ---------------------------
        # WRITE CODE TO TEMP FILE
        # ---------------------------
        with tempfile.NamedTemporaryFile(mode="w", suffix=".py", delete=False) as tmp:
            tmp.write(code)
            tmp_path = tmp.name

        # ---------------------------
        # EXECUTE THE SCRIPT
        # ---------------------------
        try:
            result = subprocess.run(
                ["python", tmp_path],
                capture_output=True,
                text=True,
                timeout=120  # 2 min timeout for selenium tasks
            )

            output = ""

            if result.stdout:
                output += f"OUTPUT:\n{result.stdout}\n"

            if result.stderr:
                output += f"ERRORS:\n{result.stderr}\n"

            if result.returncode != 0:
                output += f"EXIT CODE: {result.returncode} (Script failed)\n"
            else:
                output += f"EXIT CODE: {result.returncode} (Script completed successfully)\n"

            return output if output else "No output returned from script."

        except subprocess.TimeoutExpired:
            return "ERROR: Script execution timed out after 120 seconds."

        except Exception as e:
            return f"ERROR: Failed to execute script: {str(e)}"

        # ---------------------------
        # CLEANUP TEMP FILE
        # ---------------------------
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)
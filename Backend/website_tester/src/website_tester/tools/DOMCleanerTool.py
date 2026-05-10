from crewai.tools import BaseTool
from pydantic import BaseModel, Field
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from typing import Type
import json
import time


class DOMCleanerInput(BaseModel):
    url: str = Field(..., description="The full website URL to scrape UI elements from (e.g. https://www.example.com)")


class DOMCleanerTool(BaseTool):
    name: str = "DOM Cleaner Tool"
    description: str = (
        "Loads a website using a headless Chrome browser and extracts clean, "
        "structured UI elements including input fields, buttons, links, textareas, "
        "selects, checkboxes, radio buttons, images, headings, and paragraphs. "
        "Returns a JSON list of all visible UI elements found on the page."
    )
    args_schema: Type[BaseModel] = DOMCleanerInput

    def _run(self, url: str) -> str:
        options = Options()
        options.add_argument("--headless=new")
        options.add_argument("--no-sandbox")
        options.add_argument("--disable-dev-shm-usage")
        options.add_argument("--window-size=1920,1080")
        options.add_argument("--disable-gpu")

        driver = webdriver.Chrome(options=options)

        try:
            driver.get(url)

            # Wait for page body to load
            WebDriverWait(driver, 10).until(
                EC.presence_of_element_located((By.TAG_NAME, "body"))
            )

            # Wait for JS rendering
            time.sleep(2)

            # Scroll to bottom to trigger lazy-loaded elements
            self._scroll_page(driver)

            elements = self._clean_dom(driver)
            return json.dumps(elements, indent=2)

        except Exception as e:
            return json.dumps({"error": str(e)})
        finally:
            driver.quit()

    def _scroll_page(self, driver):
        # Scroll down in steps to load all lazy elements
        total_height = driver.execute_script("return document.body.scrollHeight")
        step = 500
        current = 0
        while current < total_height:
            driver.execute_script(f"window.scrollTo(0, {current});")
            time.sleep(0.3)
            current += step
        # Scroll back to top
        driver.execute_script("window.scrollTo(0, 0);")
        time.sleep(0.5)

    def _clean_dom(self, driver) -> list:
        elements = []

        # ---------------------------
        # INPUT FIELDS
        # ---------------------------
        for inp in driver.find_elements(By.TAG_NAME, "input"):
            if inp.is_displayed():
                elements.append({
                    "type": "input",
                    "input_type": inp.get_attribute("type"),
                    "placeholder": inp.get_attribute("placeholder"),
                    "name": inp.get_attribute("name"),
                    "id": inp.get_attribute("id"),
                    "value": inp.get_attribute("value"),
                    "required": inp.get_attribute("required"),
                    "disabled": inp.get_attribute("disabled")
                })

        # ---------------------------
        # TEXTAREAS
        # ---------------------------
        for ta in driver.find_elements(By.TAG_NAME, "textarea"):
            if ta.is_displayed():
                elements.append({
                    "type": "textarea",
                    "placeholder": ta.get_attribute("placeholder"),
                    "name": ta.get_attribute("name"),
                    "id": ta.get_attribute("id"),
                    "required": ta.get_attribute("required"),
                    "disabled": ta.get_attribute("disabled")
                })

        # ---------------------------
        # BUTTONS
        # ---------------------------
        for btn in driver.find_elements(By.TAG_NAME, "button"):
            if btn.is_displayed():
                text = btn.text.strip()
                if text:
                    elements.append({
                        "type": "button",
                        "text": text,
                        "id": btn.get_attribute("id"),
                        "name": btn.get_attribute("name"),
                        "disabled": btn.get_attribute("disabled")
                    })

        # ---------------------------
        # LINKS
        # ---------------------------
        for link in driver.find_elements(By.TAG_NAME, "a"):
            if link.is_displayed():
                text = link.text.strip()
                href = link.get_attribute("href")
                if text and href:
                    elements.append({
                        "type": "link",
                        "text": text,
                        "href": href,
                        "id": link.get_attribute("id"),
                        "target": link.get_attribute("target")
                    })

        # ---------------------------
        # SELECT DROPDOWNS
        # ---------------------------
        for sel in driver.find_elements(By.TAG_NAME, "select"):
            if sel.is_displayed():
                options = [
                    opt.text.strip()
                    for opt in sel.find_elements(By.TAG_NAME, "option")
                    if opt.text.strip()
                ]
                elements.append({
                    "type": "select",
                    "name": sel.get_attribute("name"),
                    "id": sel.get_attribute("id"),
                    "options": options,
                    "required": sel.get_attribute("required"),
                    "disabled": sel.get_attribute("disabled")
                })

        # ---------------------------
        # CHECKBOXES
        # ---------------------------
        for chk in driver.find_elements(By.CSS_SELECTOR, "input[type='checkbox']"):
            if chk.is_displayed():
                elements.append({
                    "type": "checkbox",
                    "name": chk.get_attribute("name"),
                    "id": chk.get_attribute("id"),
                    "value": chk.get_attribute("value"),
                    "checked": chk.is_selected(),
                    "disabled": chk.get_attribute("disabled")
                })

        # ---------------------------
        # RADIO BUTTONS
        # ---------------------------
        for radio in driver.find_elements(By.CSS_SELECTOR, "input[type='radio']"):
            if radio.is_displayed():
                elements.append({
                    "type": "radio",
                    "name": radio.get_attribute("name"),
                    "id": radio.get_attribute("id"),
                    "value": radio.get_attribute("value"),
                    "checked": radio.is_selected(),
                    "disabled": radio.get_attribute("disabled")
                })

        # ---------------------------
        # IMAGES
        # ---------------------------
        for img in driver.find_elements(By.TAG_NAME, "img"):
            if img.is_displayed():
                src = img.get_attribute("src")
                alt = img.get_attribute("alt")
                if src:
                    elements.append({
                        "type": "image",
                        "src": src,
                        "alt": alt,
                        "id": img.get_attribute("id")
                    })

        # ---------------------------
        # HEADINGS (H1 - H3)
        # ---------------------------
        for tag in ["h1", "h2", "h3"]:
            for heading in driver.find_elements(By.TAG_NAME, tag):
                if heading.is_displayed():
                    text = heading.text.strip()
                    if text:
                        elements.append({
                            "type": tag,
                            "text": text,
                            "id": heading.get_attribute("id")
                        })

        # ---------------------------
        # FORMS (metadata)
        # ---------------------------
        for form in driver.find_elements(By.TAG_NAME, "form"):
            if form.is_displayed():
                elements.append({
                    "type": "form",
                    "id": form.get_attribute("id"),
                    "name": form.get_attribute("name"),
                    "action": form.get_attribute("action"),
                    "method": form.get_attribute("method")
                })

        return elements
from .tools.CodeExecutorTool import CodeExecutorTool

from .tools.DOMCleanerTool import DOMCleanerTool
from crewai import Agent, Crew, Process, Task
from crewai.project import CrewBase, agent, crew, task
from crewai.agents.agent_builder.base_agent import BaseAgent
# If you want to run a snippet of code before or after the crew starts,
# you can use the @before_kickoff and @after_kickoff decorators
# https://docs.crewai.com/concepts/crews#example-crew-class-with-decorators

@CrewBase
class WebsiteTester():
    """WebsiteTester crew"""

    agents: list[BaseAgent]
    tasks: list[Task]

  
    @agent
    def dom_extractor(self) -> Agent:
        return Agent(
            config=self.agents_config['dom_extractor'], # type: ignore[index]
            tools=[DOMCleanerTool()],
            verbose=True
        )
    
    @agent
    def testcase_writer(self) -> Agent:
        return Agent(
            config=self.agents_config['testcase_writer'], # type: ignore[index]
            verbose=True
        )
    
    @agent
    def selenium_agent(self) -> Agent:
        return Agent(
            config=self.agents_config['selenium_agent'], # type: ignore[index]
            verbose=True
        )
    
    @agent
    def codeexecutor_agent(self) -> Agent:
        return Agent(
            config=self.agents_config['codeexecutor_agent'], # type: ignore[index]
            tools=[CodeExecutorTool()],
            verbose=True
        )
    
    @agent
    def report_generator_agent(self) -> Agent:
        return Agent(
            config=self.agents_config['report_generator_agent'], # type: ignore[index]
            verbose=True
        )

    # To learn more about structured task outputs,
    # task dependencies, and task callbacks, check out the documentation:
    # https://docs.crewai.com/concepts/tasks#overview-of-a-task
    @task
    def webscraper_task(self) -> Task:
        return Task(
            config=self.tasks_config['scrape_ui_elements'], # type: ignore[index]
        )
    @task
    def testcase_generation_task(self) -> Task:
        return Task(
            config=self.tasks_config['write_test_cases'], # type: ignore[index]
            context=[self.webscraper_task()] # This means that the output of the webscraper_task will be included in the input of the testcase_generation_task
        )
    @task
    def selenium_writer_task(self) -> Task:
        return Task(
            config=self.tasks_config['selenium_writer'], # type: ignore[index]
            context=[self.testcase_generation_task(), self.webscraper_task()] # This means that the output of the testcase_generation_task will be included in the input of the selenium_execution_task
        )
    @task
    def selenium_execution_task(self) -> Task:
        return Task(
            config=self.tasks_config['selenium_executer'], # type: ignore[index]
            context=[self.selenium_writer_task()] # This means that the output of the selenium_writer_task will be included in the input of the selenium_execution_task
        )
    
    @task
    def report_generation_task(self) -> Task:
        return Task(
            config=self.tasks_config['report_generator'], # type: ignore[index]
            context=[self.selenium_execution_task()] # This means that the output of the selenium_execution_task and testcase_generation_task will be included in the input of the report_generation_task
        )

   
    @crew
    def crew(self) -> Crew:
        """Creates the WebsiteTester crew"""
        # To learn how to add knowledge sources to your crew, check out the documentation:
        # https://docs.crewai.com/concepts/knowledge#what-is-knowledge

        return Crew(
            agents=self.agents, # Automatically created by the @agent decorator
            tasks=self.tasks, # Automatically created by the @task decorator
            process=Process.sequential,
            verbose=True,
            # process=Process.hierarchical, # In case you wanna use that instead https://docs.crewai.com/how-to/Hierarchical/
        )

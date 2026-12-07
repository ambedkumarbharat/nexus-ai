# Workflow inventory

Fourteen Nexus AI workflows were identified in the local export. Names below are the expected sanitized filenames.

| Area | Workflows |
| --- | --- |
| Conversation | main-agent, streaming-agent, conversation-branch |
| Models | model-sync, models-api |
| Research | deep-research, research-error-handler, update-research-progress, research-status |
| Image generation | image-generation-engine, image-studio-api, image-status-api |
| Documents | document-security-gateway, document-indexing-engine |

All files use the `.json` extension. Import into a test n8n instance first, rebind credentials, verify sub-workflow dependencies and error handlers, and activate only after testing. The public copies should contain no execution data or credentials. The original private exports must be stored securely outside the repository.

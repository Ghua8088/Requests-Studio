from pydantic import BaseModel, Field, HttpUrl
from typing import List, Dict, Any, Optional

class RequestPayload(BaseModel):
    """Configuration for a standard HTTP request."""
    method: str = Field(default="GET", description="The HTTP method (GET, POST, etc.)")
    url: str = Field(description="The full URL to request")
    headers: str = Field(default="", description="JSON string of request headers")
    body: str = Field(default="", description="The raw request body")
    params: str = Field(default="", description="JSON string of query parameters")

class AdvancedRequestPayload(RequestPayload):
    """Extended configuration for advanced HTTP requests."""
    timeout: float = Field(default=30.0, description="Request timeout in seconds")
    allow_redirects: bool = Field(default=True, description="Whether to follow HTTP redirects")
    max_retries: int = Field(default=0, description="Number of times to retry on failure")
    raise_for_status: bool = Field(default=False, description="Raise error for 4xx/5xx responses")
    is_proxy_active: bool = Field(default=False, description="Route through internal proxy")

class LoadTestPayload(RequestPayload):
    """Configuration for performance benchmarks."""
    count: int = Field(ge=1, le=1000, default=10, description="Total number of requests to send")
    concurrency: int = Field(ge=1, le=50, default=5, description="Number of concurrent workers")

class Collection(BaseModel):
    """A collection of saved requests."""
    id: Optional[int] = Field(default=None, description="The unique collection ID")
    name: str = Field(description="The display name of the collection")
    requests: List[Dict[str, Any]] = Field(default=[], description="List of requests in this collection")
    parent_id: Optional[int] = Field(default=None, description="Parent collection ID for nesting")

class Environment(BaseModel):
    """Environment variables for substitution in requests."""
    id: Optional[int] = Field(default=None, description="The unique environment ID")
    name: str = Field(description="The environment name (e.g. 'Production')")
    variables: Dict[str, Any] = Field(default={}, description="Key-value pairs for substitution")
    is_active: bool = Field(default=False, description="Whether this is the currently active environment")

class HistoryItem(BaseModel):
    """Records of previously sent requests and their responses."""
    id: Optional[int] = Field(default=None, description="The unique history entry ID")
    method: str = Field(description="The HTTP method used")
    url: str = Field(description="The request URL")
    request_data: Optional[Dict[str, Any]] = Field(default=None, description="Full details of the request")
    response_data: Optional[Dict[str, Any]] = Field(default=None, description="Full details of the response")
    status_code: Optional[int] = Field(default=None, description="Response status code")
    elapsed_ms: Optional[float] = Field(default=None, description="Request duration in milliseconds")

class ScriptPayload(BaseModel):
    """Payload for executing Python scripts in the request context."""
    script: str = Field(description="The Python code to execute")
    context: Dict[str, Any] = Field(description="Current request/response context for the script")

class GrpcPayload(BaseModel):
    """Configuration for gRPC requests."""
    url: str = Field(description="The gRPC server endpoint URL")
    method: str = Field(description="The gRPC method to call")
    data: str = Field(default="", description="JSON string of request data")
